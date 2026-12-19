import type {
  AuthUser,
  Candidate,
  CandidateStatus,
  CandidateTier,
  EmailDraft,
  Job,
  JobSummary,
  Rubric,
  ScreenBatchResponse,
} from "../types";

async function request<T>(url: string, init?: RequestInit): Promise<T> {
  const response = await fetch(url, {
    credentials: "same-origin",
    ...init,
  });
  const text = await response.text();
  let data: Record<string, unknown> = {};

  if (text) {
    try {
      data = JSON.parse(text) as Record<string, unknown>;
    } catch {
      data = {};
    }
  }

  if (!response.ok) {
    const message =
      typeof data.error === "string"
        ? data.error
        : `Request failed (${response.status})`;
    throw new Error(message);
  }

  return data as T;
}

export const api = {
  getMe: () => request<{ user: AuthUser | null }>("/api/auth/me"),

  register: (payload: { name: string; email: string; password: string }) =>
    request<{ user: AuthUser }>("/api/auth/register", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    }),

  login: (payload: { email: string; password: string }) =>
    request<{ user: AuthUser }>("/api/auth/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    }),

  logout: () =>
    request<{ ok: boolean }>("/api/auth/logout", {
      method: "POST",
    }),

  listJobs: () => request<{ jobs: JobSummary[] }>("/api/jobs"),

  getJob: (jobId: string) => request<{ job: Job }>(`/api/jobs/${jobId}`),

  loadDemo: (reset = false) =>
    request<{ job: Job; alreadyLoaded: boolean }>("/api/demo/load", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ reset }),
    }),

  generateJob: (rawJd: string, companyContext?: string) =>
    request<{ job: Job }>("/api/jobs/generate", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        rawJd,
        companyContext: companyContext?.trim() || undefined,
      }),
    }),

  updateRubric: (jobId: string, rubric: Rubric) =>
    request<{ job: Job }>(`/api/jobs/${jobId}/rubric`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ rubric }),
    }),

  updatePosting: (
    jobId: string,
    payload: { postingHeadline: string; postingBody: string },
  ) =>
    request<{ job: Job }>(`/api/jobs/${jobId}/posting`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    }),

  deleteJob: (jobId: string) =>
    request<{ ok: boolean }>(`/api/jobs/${jobId}`, {
      method: "DELETE",
    }),

  screenFiles: (jobId: string, files: File[], blindScreening: boolean) => {
    const formData = new FormData();
    formData.append("blindScreening", String(blindScreening));
    for (const file of files) {
      formData.append("resumes", file);
    }
    return request<ScreenBatchResponse>(`/api/jobs/${jobId}/screen`, {
      method: "POST",
      body: formData,
    });
  },

  screenText: (
    jobId: string,
    payload: { text: string; fileName: string; blindScreening: boolean },
  ) =>
    request<{ candidate: Candidate; candidates: Candidate[] }>(
      `/api/jobs/${jobId}/screen-text`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      },
    ),

  updateCandidate: (
    candidateId: string,
    payload: { status?: CandidateStatus; recruiterNotes?: string },
  ) =>
    request<{ candidate: Candidate }>(`/api/candidates/${candidateId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    }),

  deleteCandidate: (candidateId: string) =>
    request<{ ok: boolean }>(`/api/candidates/${candidateId}`, {
      method: "DELETE",
    }),

  draftEmail: (
    candidateId: string,
    payload: {
      type: "INTERVIEW" | "REJECTION" | "CLARIFICATION";
      tone: "WARM" | "PROFESSIONAL" | "DIRECT";
      interviewDetails?: string;
    },
  ) =>
    request<{ draft: EmailDraft; candidate: Candidate }>(
      `/api/candidates/${candidateId}/email`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      },
    ),

  exportCsvUrl: (jobId: string) => `/api/jobs/${jobId}/export.csv`,
};

export const STATUS_OPTIONS: CandidateStatus[] = [
  "NEW",
  "SHORTLISTED",
  "SCREEN",
  "HOLD",
  "REJECTED",
];

export function statusMeta(status: CandidateStatus): {
  label: string;
  classes: string;
} {
  switch (status) {
    case "SHORTLISTED":
      return {
        label: "Shortlisted",
        classes: "bg-teal-50 text-teal-700 border-teal-200",
      };
    case "SCREEN":
      return {
        label: "Phone Screen",
        classes: "bg-sky-50 text-sky-700 border-sky-200",
      };
    case "HOLD":
      return {
        label: "On Hold",
        classes: "bg-amber-50 text-amber-700 border-amber-200",
      };
    case "REJECTED":
      return {
        label: "Rejected",
        classes: "bg-rose-50 text-rose-700 border-rose-200",
      };
    default:
      return {
        label: "New",
        classes: "bg-slate-100 text-slate-700 border-slate-200",
      };
  }
}

export function tierMeta(tier: CandidateTier): {
  label: string;
  pillClasses: string;
  scoreClasses: string;
} {
  switch (tier) {
    case "STRONG_MATCH":
      return {
        label: "Strong Match",
        pillClasses: "bg-[#CCFBF1] text-[#0F766E] border-teal-200",
        scoreClasses: "bg-[#0D9488] text-white",
      };
    case "POTENTIAL":
      return {
        label: "Potential",
        pillClasses: "bg-amber-50 text-amber-800 border-amber-200",
        scoreClasses: "bg-amber-500 text-white",
      };
    default:
      return {
        label: "Weak Fit",
        pillClasses: "bg-[#FFE4E6] text-[#BE123C] border-rose-200",
        scoreClasses: "bg-rose-600 text-white",
      };
  }
}

export function severityMeta(
  severity: "CRITICAL" | "MODERATE" | "MINOR",
): string {
  switch (severity) {
    case "CRITICAL":
      return "bg-[#FFE4E6] text-[#BE123C] border-rose-200";
    case "MODERATE":
      return "bg-amber-50 text-amber-800 border-amber-200";
    default:
      return "bg-slate-100 text-slate-700 border-slate-200";
  }
}

export function fitMeta(fit: "HIGH" | "MEDIUM" | "NICHE"): string {
  switch (fit) {
    case "HIGH":
      return "bg-[#CCFBF1] text-[#0F766E] border-teal-200";
    case "NICHE":
      return "bg-slate-900 text-teal-300 border-slate-800";
    default:
      return "bg-amber-50 text-amber-800 border-amber-200";
  }
}

export function formatShortDate(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
  });
}

export function getInitials(name: string): string {
  const parts = name
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length === 0) return "?";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}