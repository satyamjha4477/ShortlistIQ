import { z } from "zod";

export const WeightsSchema = z.object({
  skills: z.number().min(0).max(100),
  experience: z.number().min(0).max(100),
  projects: z.number().min(0).max(100),
  communication: z.number().min(0).max(100),
});

export const RubricSchema = z.object({
  roleSummary: z.string().min(1),
  mustHaves: z.array(z.string().min(1)).min(1).max(10),
  niceToHaves: z.array(z.string().min(1)).max(10),
  redFlags: z.array(z.string().min(1)).max(8),
  weights: WeightsSchema,
});

export const PlatformRecSchema = z.object({
  platformId: z.string().min(1).optional(),
  name: z.string().min(1),
  category: z.string().min(1),
  reason: z.string().min(1),
  estimatedFit: z.enum(["HIGH", "MEDIUM", "NICHE"]),
  postingTip: z.string().min(1),
  url: z.string().url().optional(),
  pricingNote: z.string().min(1).optional(),
});

export const InclusiveNoteSchema = z.object({
  original: z.string().min(1),
  suggestion: z.string().min(1),
  reason: z.string().min(1),
});

export const JobGenerationSchema = z.object({
  title: z.string().min(1),
  postingHeadline: z.string().min(1),
  postingBody: z.string().min(1),
  inclusiveNotes: z.array(InclusiveNoteSchema),
  platforms: z.array(PlatformRecSchema).min(3).max(8),
  rubric: RubricSchema,
});

export const EvidenceItemSchema = z.object({
  criterion: z.string().min(1),
  quote: z.string().min(1),
  assessment: z.string().min(1),
});

export const GapItemSchema = z.object({
  area: z.string().min(1),
  severity: z.enum(["CRITICAL", "MODERATE", "MINOR"]),
  detail: z.string().min(1),
});

export const InterviewQuestionSchema = z.object({
  question: z.string().min(1),
  targets: z.string().min(1),
  lookFor: z.string().min(1),
});

export const CandidateScreeningSchema = z.object({
  candidateName: z.string().min(1),
  email: z.string().nullable(),
  phone: z.string().nullable(),
  location: z.string().nullable(),
  skillsScore: z.number().min(0).max(100),
  experienceScore: z.number().min(0).max(100),
  projectsScore: z.number().min(0).max(100),
  communicationScore: z.number().min(0).max(100),
  summary: z.string().min(1),
  strengths: z.array(EvidenceItemSchema).min(1).max(6),
  gaps: z.array(GapItemSchema).max(6),
  keywordStuffingFlag: z.boolean(),
  keywordStuffingNote: z.string().nullable(),
  interviewQuestions: z.array(InterviewQuestionSchema).min(2).max(5),
});

export const EmailDraftSchema = z.object({
  subject: z.string().min(1),
  body: z.string().min(1),
});

export const CandidateStatusSchema = z.enum([
  "NEW",
  "SHORTLISTED",
  "SCREEN",
  "HOLD",
  "REJECTED",
]);

export const GenerateJobRequestSchema = z.object({
  rawJd: z.string().trim().min(40, "Please paste at least 40 characters of job description."),
  companyContext: z.string().trim().max(1000).optional(),
});

export const UpdateCandidateRequestSchema = z.object({
  status: CandidateStatusSchema.optional(),
  recruiterNotes: z.string().max(4000).optional(),
});

export const EmailRequestSchema = z.object({
  type: z.enum(["INTERVIEW", "REJECTION", "CLARIFICATION"]),
  tone: z.enum(["WARM", "PROFESSIONAL", "DIRECT"]).default("WARM"),
  interviewDetails: z.string().trim().max(600).optional(),
});

export const UpdateRubricRequestSchema = z.object({
  rubric: RubricSchema,
});

export const UpdatePostingRequestSchema = z.object({
  postingHeadline: z.string().trim().min(5, "Headline must be at least 5 characters.").max(200),
  postingBody: z.string().trim().min(40, "Posting body must be at least 40 characters.").max(20000),
});

export const RegisterRequestSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "Name must be at least 2 characters.")
    .max(80, "Name is too long."),
  email: z.string().trim().toLowerCase().email("Please enter a valid email."),
  password: z
    .string()
    .min(8, "Password must be at least 8 characters.")
    .max(128, "Password is too long."),
});

export const LoginRequestSchema = z.object({
  email: z.string().trim().toLowerCase().email("Please enter a valid email."),
  password: z.string().min(1, "Please enter your password.").max(128),
});

export type Weights = z.infer<typeof WeightsSchema>;
export type Rubric = z.infer<typeof RubricSchema>;
export type PlatformRec = z.infer<typeof PlatformRecSchema>;
export type InclusiveNote = z.infer<typeof InclusiveNoteSchema>;
export type JobGeneration = z.infer<typeof JobGenerationSchema>;
export type CandidateScreening = z.infer<typeof CandidateScreeningSchema>;
export type EvidenceItem = z.infer<typeof EvidenceItemSchema>;
export type GapItem = z.infer<typeof GapItemSchema>;
export type InterviewQuestion = z.infer<typeof InterviewQuestionSchema>;
export type CandidateStatus = z.infer<typeof CandidateStatusSchema>;
export type EmailDraft = z.infer<typeof EmailDraftSchema>;

export const DEFAULT_WEIGHTS: Weights = {
  skills: 35,
  experience: 25,
  projects: 25,
  communication: 15,
};

export function normalizeWeights(weights: Weights): Weights {
  const total =
    weights.skills + weights.experience + weights.projects + weights.communication;
  if (!Number.isFinite(total) || total <= 0) {
    return DEFAULT_WEIGHTS;
  }
  const skills = Math.round((weights.skills / total) * 100);
  const experience = Math.round((weights.experience / total) * 100);
  const projects = Math.round((weights.projects / total) * 100);
  const communication = Math.max(0, 100 - skills - experience - projects);
  return { skills, experience, projects, communication };
}

export function clampScore(value: number): number {
  return Math.max(0, Math.min(100, Math.round(value)));
}

export function computeOverallScore(
  scores: {
    skillsScore: number;
    experienceScore: number;
    projectsScore: number;
    communicationScore: number;
  },
  weights: Weights,
): number {
  const w = normalizeWeights(weights);
  const raw =
    (clampScore(scores.skillsScore) * w.skills +
      clampScore(scores.experienceScore) * w.experience +
      clampScore(scores.projectsScore) * w.projects +
      clampScore(scores.communicationScore) * w.communication) /
    100;
  return clampScore(raw);
}

export function scoreToTier(overallScore: number): "STRONG_MATCH" | "POTENTIAL" | "WEAK" {
  if (overallScore >= 78) return "STRONG_MATCH";
  if (overallScore >= 55) return "POTENTIAL";
  return "WEAK";
}