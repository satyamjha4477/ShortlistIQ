export interface AuthUser {
  id: string;
  name: string;
  email: string;
}

export interface Weights {
  skills: number;
  experience: number;
  projects: number;
  communication: number;
}

export interface Rubric {
  roleSummary: string;
  mustHaves: string[];
  niceToHaves: string[];
  redFlags: string[];
  weights: Weights;
}

export interface PlatformRec {
  platformId?: string;
  name: string;
  category: string;
  reason: string;
  estimatedFit: "HIGH" | "MEDIUM" | "NICHE";
  postingTip: string;
  url?: string;
  pricingNote?: string;
}

export interface InclusiveNote {
  original: string;
  suggestion: string;
  reason: string;
}

export interface EvidenceItem {
  criterion: string;
  quote: string;
  assessment: string;
}

export interface GapItem {
  area: string;
  severity: "CRITICAL" | "MODERATE" | "MINOR";
  detail: string;
}

export interface InterviewQuestion {
  question: string;
  targets: string;
  lookFor: string;
}

export type CandidateStatus =
  | "NEW"
  | "SHORTLISTED"
  | "SCREEN"
  | "HOLD"
  | "REJECTED";

export type CandidateTier = "STRONG_MATCH" | "POTENTIAL" | "WEAK";

export interface Candidate {
  id: string;
  jobId: string;
  fileName: string;
  contentHash: string;
  blindScreened: boolean;
  candidateName: string;
  email: string | null;
  phone: string | null;
  location: string | null;
  rawText: string;
  parseWarning: string | null;
  skillsScore: number;
  experienceScore: number;
  projectsScore: number;
  communicationScore: number;
  overallScore: number;
  tier: CandidateTier;
  summary: string;
  strengths: EvidenceItem[];
  gaps: GapItem[];
  keywordStuffingFlag: boolean;
  keywordStuffingNote: string | null;
  interviewQuestions: InterviewQuestion[];
  status: CandidateStatus;
  recruiterNotes: string;
  draftEmailSubject: string | null;
  draftEmailBody: string | null;
  draftEmailType: "INTERVIEW" | "REJECTION" | "CLARIFICATION" | null;
  isDemo: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface Job {
  id: string;
  title: string;
  companyContext: string | null;
  rawJd: string;
  postingHeadline: string;
  postingBody: string;
  inclusiveNotes: InclusiveNote[];
  platforms: PlatformRec[];
  rubric: Rubric;
  isDemo: boolean;
  createdAt: string;
  updatedAt: string;
  candidates: Candidate[];
}

export interface JobSummary {
  id: string;
  title: string;
  companyContext: string | null;
  postingHeadline: string;
  isDemo: boolean;
  createdAt: string;
  updatedAt: string;
  candidateCount: number;
  shortlistedCount: number;
  topScore: number | null;
}

export interface EmailDraft {
  subject: string;
  body: string;
}

export interface ScreenBatchResponse {
  added: Array<{ status: "added"; fileName: string; candidate: Candidate }>;
  duplicates: Array<{
    status: "duplicate";
    fileName: string;
    existingCandidateId: string;
  }>;
  failed: Array<{ status: "failed"; fileName: string; error: string }>;
  candidates: Candidate[];
}