import "dotenv/config";
import express, { type NextFunction, type Request, type Response } from "express";
import multer from "multer";
import { ZodError } from "zod";
import {
  clearSessionCookie,
  getCurrentUser,
  getOwnerId,
  hashPassword,
  resolveAuthUser,
  setSessionCookie,
  signSessionToken,
  verifyPassword,
} from "./lib/auth";
import { prisma } from "./lib/db";
import { buildDemoCandidatesPayload, DEMO_JOB_DATA } from "./lib/demo-data";
import {
  draftCandidateEmail,
  generateJobArtifacts,
  screenCandidateResume,
} from "./lib/gemini";
import {
  hashContent,
  parseResumeBuffer,
  redactForBlindScreening,
} from "./lib/parser";
import { enrichPlatforms } from "./lib/platforms";
import {
  EmailRequestSchema,
  GenerateJobRequestSchema,
  LoginRequestSchema,
  RegisterRequestSchema,
  RubricSchema,
  UpdateCandidateRequestSchema,
  UpdatePostingRequestSchema,
  UpdateRubricRequestSchema,
  computeOverallScore,
  normalizeWeights,
  scoreToTier,
  type EvidenceItem,
  type GapItem,
  type PlatformRec,
  type Rubric,
} from "./lib/schemas";

const app = express();

app.disable("x-powered-by");
app.use((_req, res, next) => {
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("X-Frame-Options", "DENY");
  res.setHeader("Referrer-Policy", "strict-origin-when-cross-origin");
  next();
});

app.use(express.json({ limit: "2mb" }));

// Attach authenticated user (if valid HttpOnly JWT cookie is present)
app.use(async (req, res, next) => {
  try {
    res.locals.user = await resolveAuthUser(req);
    next();
  } catch (error) {
    next(error);
  }
});

const ALLOWED_RESUME_EXT = /\.(pdf|docx|txt|md)$/i;

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 4 * 1024 * 1024,
    files: 10,
  },
  fileFilter: (_req, file, cb) => {
    if (ALLOWED_RESUME_EXT.test(file.originalname)) {
      cb(null, true);
    } else {
      cb(new Error("Unsupported file type. Upload PDF, DOCX, TXT, or MD resumes."));
    }
  },
});

function toJson(value: unknown) {
  return JSON.parse(JSON.stringify(value));
}

function formatJob<T extends { platforms: unknown }>(
  job: T,
): Omit<T, "platforms"> & { platforms: PlatformRec[] } {
  return {
    ...job,
    platforms: enrichPlatforms(job.platforms),
  };
}

function escapeCsv(value: unknown): string {
  const raw = String(value ?? "");
  const safe = /^[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw;
  if (/[",\n\r]/.test(safe)) {
    return `"${safe.replace(/"/g, '""')}"`;
  }
  return safe;
}

function parseJobRubric(raw: unknown): Rubric {
  return RubricSchema.parse(raw);
}

async function runWithConcurrency<T, R>(
  items: T[],
  limit: number,
  worker: (item: T) => Promise<R>,
): Promise<R[]> {
  const results: R[] = new Array(items.length);
  let cursor = 0;

  async function next() {
    while (cursor < items.length) {
      const idx = cursor++;
      results[idx] = await worker(items[idx]);
    }
  }

  const workers = Array.from({ length: Math.min(limit, items.length) }, () => next());
  await Promise.all(workers);
  return results;
}

app.get("/api/health", async (_req, res, next) => {
  try {
    await prisma.$queryRaw`SELECT 1`;
    res.json({
      ok: true,
      db: "connected",
      model:
        process.env.GEMINI_MODEL?.trim().replace(/^["']+|["']+$/g, "").trim() ||
        "gemini-3.5-flash-lite",
    });
  } catch (error) {
    next(error);
  }
});

// ---- Auth Routes ----

app.get("/api/auth/me", (_req, res) => {
  res.json({ user: getCurrentUser(res) });
});

app.post("/api/auth/register", async (req, res, next) => {
  try {
    const { name, email, password } = RegisterRequestSchema.parse(req.body);

    const existing = await prisma.user.findUnique({ where: { email } });
    if (existing) {
      res.status(409).json({ error: "An account with this email already exists." });
      return;
    }

    const user = await prisma.user.create({
      data: {
        name,
        email,
        passwordHash: hashPassword(password),
      },
      select: { id: true, name: true, email: true },
    });

    const token = await signSessionToken(user);
    setSessionCookie(res, token);
    res.status(201).json({ user });
  } catch (error) {
    next(error);
  }
});

app.post("/api/auth/login", async (req, res, next) => {
  try {
    const { email, password } = LoginRequestSchema.parse(req.body);

    const record = await prisma.user.findUnique({ where: { email } });
    if (!record || !verifyPassword(password, record.passwordHash)) {
      res.status(401).json({ error: "Invalid email or password." });
      return;
    }

    const user = { id: record.id, name: record.name, email: record.email };
    const token = await signSessionToken(user);
    setSessionCookie(res, token);
    res.json({ user });
  } catch (error) {
    next(error);
  }
});

app.post("/api/auth/logout", (_req, res) => {
  clearSessionCookie(res);
  res.json({ ok: true });
});

// ---- Demo & Job Routes (scoped to signed-in userId, or null for Guest Demo) ----

app.post("/api/demo/load", async (req, res, next) => {
  try {
    const ownerId = getOwnerId(res);
    const reset = Boolean(req.body?.reset);

    if (reset) {
      await prisma.job.deleteMany({ where: { isDemo: true, userId: ownerId } });
    } else {
      const existing = await prisma.job.findFirst({
        where: { isDemo: true, userId: ownerId },
        include: {
          candidates: {
            orderBy: [{ overallScore: "desc" }, { createdAt: "desc" }],
          },
        },
        orderBy: { createdAt: "desc" },
      });

      if (existing) {
        res.json({ job: formatJob(existing), alreadyLoaded: true });
        return;
      }
    }

    const createdJob = await prisma.job.create({
      data: {
        userId: ownerId,
        title: DEMO_JOB_DATA.title,
        companyContext: DEMO_JOB_DATA.companyContext,
        rawJd: DEMO_JOB_DATA.rawJd,
        postingHeadline: DEMO_JOB_DATA.postingHeadline,
        postingBody: DEMO_JOB_DATA.postingBody,
        inclusiveNotes: toJson(DEMO_JOB_DATA.inclusiveNotes),
        platforms: toJson(DEMO_JOB_DATA.platforms),
        rubric: toJson(DEMO_JOB_DATA.rubric),
        isDemo: true,
      },
    });

    const candidateSeeds = buildDemoCandidatesPayload(createdJob.id);
    for (const seed of candidateSeeds) {
      await prisma.candidate.create({
        data: {
          ...seed,
          strengths: toJson(seed.strengths),
          gaps: toJson(seed.gaps),
          interviewQuestions: toJson(seed.interviewQuestions),
        },
      });
    }

    const fullJob = await prisma.job.findUniqueOrThrow({
      where: { id: createdJob.id },
      include: {
        candidates: {
          orderBy: [{ overallScore: "desc" }, { createdAt: "desc" }],
        },
      },
    });

    res.status(201).json({ job: formatJob(fullJob), alreadyLoaded: false });
  } catch (error) {
    next(error);
  }
});

app.get("/api/jobs", async (_req, res, next) => {
  try {
    const ownerId = getOwnerId(res);
    const jobs = await prisma.job.findMany({
      where: { userId: ownerId },
      orderBy: { createdAt: "desc" },
      select: {
        id: true,
        title: true,
        companyContext: true,
        postingHeadline: true,
        isDemo: true,
        createdAt: true,
        updatedAt: true,
        candidates: {
          select: {
            overallScore: true,
            tier: true,
            status: true,
          },
        },
      },
    });

    const formatted = jobs.map((job) => {
      const count = job.candidates.length;
      const shortlistedCount = job.candidates.filter(
        (c) => c.status === "SHORTLISTED",
      ).length;
      const topScore = count
        ? Math.max(...job.candidates.map((c) => c.overallScore))
        : null;

      return {
        id: job.id,
        title: job.title,
        companyContext: job.companyContext,
        postingHeadline: job.postingHeadline,
        isDemo: job.isDemo,
        createdAt: job.createdAt,
        updatedAt: job.updatedAt,
        candidateCount: count,
        shortlistedCount,
        topScore,
      };
    });

    res.json({ jobs: formatted });
  } catch (error) {
    next(error);
  }
});

app.get("/api/jobs/:jobId", async (req, res, next) => {
  try {
    const ownerId = getOwnerId(res);
    const jobId = String(req.params.jobId);
    const job = await prisma.job.findUnique({
      where: { id: jobId },
      include: {
        candidates: {
          orderBy: [{ overallScore: "desc" }, { createdAt: "desc" }],
        },
      },
    });

    if (!job || job.userId !== ownerId) {
      res.status(404).json({ error: "Job not found." });
      return;
    }

    res.json({ job: formatJob(job) });
  } catch (error) {
    next(error);
  }
});

app.post("/api/jobs/generate", async (req, res, next) => {
  try {
    const ownerId = getOwnerId(res);
    const { rawJd, companyContext } = GenerateJobRequestSchema.parse(req.body);
    const generated = await generateJobArtifacts(rawJd, companyContext);

    const job = await prisma.job.create({
      data: {
        userId: ownerId,
        title: generated.title,
        companyContext: companyContext || null,
        rawJd,
        postingHeadline: generated.postingHeadline,
        postingBody: generated.postingBody,
        inclusiveNotes: toJson(generated.inclusiveNotes),
        platforms: toJson(generated.platforms),
        rubric: toJson(generated.rubric),
        isDemo: false,
      },
      include: {
        candidates: true,
      },
    });

    res.status(201).json({ job: formatJob(job) });
  } catch (error) {
    next(error);
  }
});

app.patch("/api/jobs/:jobId/rubric", async (req, res, next) => {
  try {
    const ownerId = getOwnerId(res);
    const jobId = String(req.params.jobId);
    const { rubric } = UpdateRubricRequestSchema.parse(req.body);
    const normalizedRubric: Rubric = {
      ...rubric,
      weights: normalizeWeights(rubric.weights),
    };

    const existing = await prisma.job.findUnique({
      where: { id: jobId },
      include: { candidates: true },
    });

    if (!existing || existing.userId !== ownerId) {
      res.status(404).json({ error: "Job not found." });
      return;
    }

    await prisma.$transaction([
      prisma.job.update({
        where: { id: jobId },
        data: { rubric: toJson(normalizedRubric) },
      }),
      ...existing.candidates.map((candidate) => {
        const overallScore = computeOverallScore(
          {
            skillsScore: candidate.skillsScore,
            experienceScore: candidate.experienceScore,
            projectsScore: candidate.projectsScore,
            communicationScore: candidate.communicationScore,
          },
          normalizedRubric.weights,
        );
        return prisma.candidate.update({
          where: { id: candidate.id },
          data: {
            overallScore,
            tier: scoreToTier(overallScore),
          },
        });
      }),
    ]);

    const updated = await prisma.job.findUniqueOrThrow({
      where: { id: jobId },
      include: {
        candidates: {
          orderBy: [{ overallScore: "desc" }, { createdAt: "desc" }],
        },
      },
    });

    res.json({ job: formatJob(updated) });
  } catch (error) {
    next(error);
  }
});

app.patch("/api/jobs/:jobId/posting", async (req, res, next) => {
  try {
    const ownerId = getOwnerId(res);
    const jobId = String(req.params.jobId);
    const { postingHeadline, postingBody } = UpdatePostingRequestSchema.parse(
      req.body,
    );

    const existing = await prisma.job.findUnique({ where: { id: jobId } });
    if (!existing || existing.userId !== ownerId) {
      res.status(404).json({ error: "Job not found." });
      return;
    }

    const updated = await prisma.job.update({
      where: { id: jobId },
      data: { postingHeadline, postingBody },
      include: {
        candidates: {
          orderBy: [{ overallScore: "desc" }, { createdAt: "desc" }],
        },
      },
    });

    res.json({ job: formatJob(updated) });
  } catch (error) {
    next(error);
  }
});

app.delete("/api/jobs/:jobId", async (req, res, next) => {
  try {
    const ownerId = getOwnerId(res);
    const jobId = String(req.params.jobId);

    const existing = await prisma.job.findUnique({
      where: { id: jobId },
      select: { id: true, userId: true },
    });
    if (!existing || existing.userId !== ownerId) {
      res.status(404).json({ error: "Job not found." });
      return;
    }

    await prisma.job.delete({ where: { id: jobId } });
    res.json({ ok: true });
  } catch (error) {
    next(error);
  }
});

app.post(
  "/api/jobs/:jobId/screen",
  upload.array("resumes", 10),
  async (req, res, next) => {
    try {
      const ownerId = getOwnerId(res);
      const jobId = String(req.params.jobId);
      const blindScreening =
        req.body?.blindScreening === "true" || req.body?.blindScreening === true;
      const files = (req.files as Express.Multer.File[] | undefined) ?? [];

      if (files.length === 0) {
        res
          .status(400)
          .json({ error: "Please upload at least one PDF, DOCX, or TXT resume." });
        return;
      }

      const job = await prisma.job.findUnique({ where: { id: jobId } });
      if (!job || job.userId !== ownerId) {
        res.status(404).json({ error: "Job not found." });
        return;
      }

      const rubric = parseJobRubric(job.rubric);

      const outcomes = await runWithConcurrency(files, 3, async (file) => {
        try {
          const parsed = await parseResumeBuffer(
            file.buffer,
            file.originalname,
            file.mimetype,
          );

          const duplicate = await prisma.candidate.findUnique({
            where: {
              jobId_contentHash: {
                jobId,
                contentHash: parsed.contentHash,
              },
            },
          });

          if (duplicate) {
            return {
              status: "duplicate" as const,
              fileName: file.originalname,
              existingCandidateId: duplicate.id,
            };
          }

          const textForAi = blindScreening
            ? redactForBlindScreening(parsed.rawText)
            : parsed.rawText;

          const screened = await screenCandidateResume({
            jobTitle: job.title,
            rawJd: job.rawJd,
            rubric,
            resumeText: textForAi.slice(0, 25000),
            fileName: file.originalname,
            blindScreening,
          });

          const overallScore = computeOverallScore(
            {
              skillsScore: screened.skillsScore,
              experienceScore: screened.experienceScore,
              projectsScore: screened.projectsScore,
              communicationScore: screened.communicationScore,
            },
            rubric.weights,
          );

          const extMatch = file.originalname
            .toLowerCase()
            .match(/\.(pdf|docx|txt|md)$/);
          const storedFileName = blindScreening
            ? `redacted_resume${extMatch ? extMatch[0] : ".txt"}`
            : file.originalname;

          const created = await prisma.candidate.create({
            data: {
              jobId,
              fileName: storedFileName,
              contentHash: parsed.contentHash,
              blindScreened: blindScreening,
              candidateName: screened.candidateName,
              email: screened.email,
              phone: screened.phone,
              location: screened.location,
              rawText: (blindScreening ? textForAi : parsed.rawText).slice(0, 30000),
              parseWarning: parsed.parseWarning,
              skillsScore: screened.skillsScore,
              experienceScore: screened.experienceScore,
              projectsScore: screened.projectsScore,
              communicationScore: screened.communicationScore,
              overallScore,
              tier: scoreToTier(overallScore),
              summary: screened.summary,
              strengths: toJson(screened.strengths),
              gaps: toJson(screened.gaps),
              keywordStuffingFlag: screened.keywordStuffingFlag,
              keywordStuffingNote: screened.keywordStuffingNote,
              interviewQuestions: toJson(screened.interviewQuestions),
              status: "NEW",
              recruiterNotes: "",
              isDemo: false,
            },
          });

          return {
            status: "added" as const,
            fileName: file.originalname,
            candidate: created,
          };
        } catch (err) {
          return {
            status: "failed" as const,
            fileName: file.originalname,
            error: err instanceof Error ? err.message : "Failed to screen resume",
          };
        }
      });

      const candidates = await prisma.candidate.findMany({
        where: { jobId },
        orderBy: [{ overallScore: "desc" }, { createdAt: "desc" }],
      });

      res.status(201).json({
        added: outcomes.filter((o) => o.status === "added"),
        duplicates: outcomes.filter((o) => o.status === "duplicate"),
        failed: outcomes.filter((o) => o.status === "failed"),
        candidates,
      });
    } catch (error) {
      next(error);
    }
  },
);

app.post("/api/jobs/:jobId/screen-text", async (req, res, next) => {
  try {
    const ownerId = getOwnerId(res);
    const jobId = String(req.params.jobId);
    const rawText = String(req.body?.text ?? "").trim();
    const fileName =
      String(req.body?.fileName ?? "pasted_resume.txt").trim() ||
      "pasted_resume.txt";
    const blindScreening = Boolean(req.body?.blindScreening);

    if (rawText.length < 60) {
      res
        .status(400)
        .json({ error: "Please paste at least 60 characters of resume text." });
      return;
    }

    const job = await prisma.job.findUnique({ where: { id: jobId } });
    if (!job || job.userId !== ownerId) {
      res.status(404).json({ error: "Job not found." });
      return;
    }

    const contentHash = hashContent(rawText);
    const duplicate = await prisma.candidate.findUnique({
      where: { jobId_contentHash: { jobId, contentHash } },
    });

    if (duplicate) {
      res.status(409).json({
        error: "An identical resume was already screened for this role.",
        candidate: duplicate,
      });
      return;
    }

    const rubric = parseJobRubric(job.rubric);
    const textForAi = blindScreening ? redactForBlindScreening(rawText) : rawText;

    const screened = await screenCandidateResume({
      jobTitle: job.title,
      rawJd: job.rawJd,
      rubric,
      resumeText: textForAi.slice(0, 25000),
      fileName,
      blindScreening,
    });

    const overallScore = computeOverallScore(
      {
        skillsScore: screened.skillsScore,
        experienceScore: screened.experienceScore,
        projectsScore: screened.projectsScore,
        communicationScore: screened.communicationScore,
      },
      rubric.weights,
    );

    const candidate = await prisma.candidate.create({
      data: {
        jobId,
        fileName: blindScreening ? "redacted_resume.txt" : fileName,
        contentHash,
        blindScreened: blindScreening,
        candidateName: screened.candidateName,
        email: screened.email,
        phone: screened.phone,
        location: screened.location,
        rawText: textForAi.slice(0, 30000),
        parseWarning: null,
        skillsScore: screened.skillsScore,
        experienceScore: screened.experienceScore,
        projectsScore: screened.projectsScore,
        communicationScore: screened.communicationScore,
        overallScore,
        tier: scoreToTier(overallScore),
        summary: screened.summary,
        strengths: toJson(screened.strengths),
        gaps: toJson(screened.gaps),
        keywordStuffingFlag: screened.keywordStuffingFlag,
        keywordStuffingNote: screened.keywordStuffingNote,
        interviewQuestions: toJson(screened.interviewQuestions),
        status: "NEW",
        recruiterNotes: "",
        isDemo: false,
      },
    });

    const candidates = await prisma.candidate.findMany({
      where: { jobId },
      orderBy: [{ overallScore: "desc" }, { createdAt: "desc" }],
    });

    res.status(201).json({ candidate, candidates });
  } catch (error) {
    next(error);
  }
});

app.patch("/api/candidates/:candidateId", async (req, res, next) => {
  try {
    const ownerId = getOwnerId(res);
    const candidateId = String(req.params.candidateId);
    const data = UpdateCandidateRequestSchema.parse(req.body);

    const existing = await prisma.candidate.findUnique({
      where: { id: candidateId },
      select: { id: true, job: { select: { userId: true } } },
    });

    if (!existing || existing.job.userId !== ownerId) {
      res.status(404).json({ error: "Candidate not found." });
      return;
    }

    const candidate = await prisma.candidate.update({
      where: { id: candidateId },
      data,
    });

    res.json({ candidate });
  } catch (error) {
    next(error);
  }
});

app.delete("/api/candidates/:candidateId", async (req, res, next) => {
  try {
    const ownerId = getOwnerId(res);
    const candidateId = String(req.params.candidateId);

    const existing = await prisma.candidate.findUnique({
      where: { id: candidateId },
      select: { id: true, job: { select: { userId: true } } },
    });

    if (!existing || existing.job.userId !== ownerId) {
      res.status(404).json({ error: "Candidate not found." });
      return;
    }

    await prisma.candidate.delete({ where: { id: candidateId } });
    res.json({ ok: true });
  } catch (error) {
    next(error);
  }
});

app.post("/api/candidates/:candidateId/email", async (req, res, next) => {
  try {
    const ownerId = getOwnerId(res);
    const candidateId = String(req.params.candidateId);
    const payload = EmailRequestSchema.parse(req.body);

    const candidate = await prisma.candidate.findUnique({
      where: { id: candidateId },
      include: { job: true },
    });

    if (!candidate || candidate.job.userId !== ownerId) {
      res.status(404).json({ error: "Candidate not found." });
      return;
    }

    const draft = await draftCandidateEmail({
      jobTitle: candidate.job.title,
      companyContext: candidate.job.companyContext,
      candidateName: candidate.candidateName,
      summary: candidate.summary,
      strengths: (candidate.strengths as unknown as EvidenceItem[]) ?? [],
      gaps: (candidate.gaps as unknown as GapItem[]) ?? [],
      type: payload.type,
      tone: payload.tone,
      interviewDetails: payload.interviewDetails,
    });

    const updated = await prisma.candidate.update({
      where: { id: candidateId },
      data: {
        draftEmailSubject: draft.subject,
        draftEmailBody: draft.body,
        draftEmailType: payload.type,
      },
    });

    res.json({ draft, candidate: updated });
  } catch (error) {
    next(error);
  }
});

app.get("/api/jobs/:jobId/export.csv", async (req, res, next) => {
  try {
    const ownerId = getOwnerId(res);
    const jobId = String(req.params.jobId);
    const job = await prisma.job.findUnique({
      where: { id: jobId },
      include: {
        candidates: {
          orderBy: [{ overallScore: "desc" }, { createdAt: "desc" }],
        },
      },
    });

    if (!job || job.userId !== ownerId) {
      res.status(404).json({ error: "Job not found." });
      return;
    }

    const headers = [
      "Rank",
      "Candidate Name",
      "Email",
      "Phone",
      "Location",
      "Overall Score",
      "Tier",
      "Pipeline Status",
      "Skills",
      "Experience",
      "Projects",
      "Communication",
      "Blind Screened",
      "Keyword Stuffing Flag",
      "Summary",
      "Recruiter Notes",
    ];

    const rows = job.candidates.map((c, idx) =>
      [
        idx + 1,
        c.candidateName,
        c.email ?? "",
        c.phone ?? "",
        c.location ?? "",
        c.overallScore,
        c.tier,
        c.status,
        c.skillsScore,
        c.experienceScore,
        c.projectsScore,
        c.communicationScore,
        c.blindScreened ? "Yes" : "No",
        c.keywordStuffingFlag ? "FLAGGED" : "Clear",
        c.summary,
        c.recruiterNotes,
      ]
        .map(escapeCsv)
        .join(","),
    );

    const csv = [headers.map(escapeCsv).join(","), ...rows].join("\n");
    const safeSlug = job.title
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/(^-|-$)/g, "");

    res.setHeader("Content-Type", "text/csv; charset=utf-8");
    res.setHeader(
      "Content-Disposition",
      `attachment; filename="shortlistiq-${safeSlug || "candidates"}.csv"`,
    );
    res.send(csv);
  } catch (error) {
    next(error);
  }
});

app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
  if (err instanceof ZodError) {
    res.status(400).json({
      error: err.issues
        .map((i) => `${i.path.join(".") || "input"}: ${i.message}`)
        .join("; "),
    });
    return;
  }

  if (err instanceof multer.MulterError) {
    res.status(400).json({ error: `Upload error: ${err.message}` });
    return;
  }

  if (
    err instanceof Error &&
    (err.message.startsWith("Unsupported file type") ||
      err.message.startsWith("Server auth is not configured"))
  ) {
    res.status(err.message.startsWith("Unsupported") ? 400 : 500).json({
      error: err.message,
    });
    return;
  }

  console.error("[ShortlistIQ API Error]", err);

  const isProd = process.env.VERCEL === "1";
  const rawMessage =
    err instanceof Error ? err.message : "An unexpected server error occurred.";
  const safeMessage =
    isProd && !rawMessage.startsWith("AI generation failed")
      ? "An internal server error occurred. Please try again."
      : rawMessage;

  res.status(500).json({ error: safeMessage });
});

const port = Number(process.env.PORT || 3001);
if (!process.env.VERCEL) {
  app.listen(port, () => {
    console.log(`ShortlistIQ API listening on http://localhost:${port}`);
  });
}

export default app;