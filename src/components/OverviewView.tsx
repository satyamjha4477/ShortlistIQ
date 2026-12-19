import {
  ArrowRight,
  CheckCircle2,
  Clock,
  Download,
  EyeOff,
  ShieldAlert,
  Sparkles,
  Target,
  Upload,
  Users,
} from "lucide-react";
import { api, getInitials, statusMeta, tierMeta } from "../lib/api";
import type { Candidate, CandidateStatus, Job } from "../types";

interface OverviewViewProps {
  job: Job;
  onNavigate: (view: "screen" | "candidates" | "rubric") => void;
  onSelectCandidate: (candidate: Candidate) => void;
}

const PIPELINE_STAGES: Array<{
  status: CandidateStatus;
  label: string;
  barColor: string;
}> = [
  { status: "SHORTLISTED", label: "Shortlisted", barColor: "bg-[#0D9488]" },
  { status: "SCREEN", label: "Phone Screen", barColor: "bg-sky-500" },
  { status: "NEW", label: "New", barColor: "bg-slate-400" },
  { status: "HOLD", label: "On Hold", barColor: "bg-amber-500" },
  { status: "REJECTED", label: "Rejected", barColor: "bg-rose-500" },
];

export function OverviewView({
  job,
  onNavigate,
  onSelectCandidate,
}: OverviewViewProps) {
  const candidates = job.candidates;
  const total = candidates.length;
  const strongCount = candidates.filter((c) => c.tier === "STRONG_MATCH").length;
  const activeCount = candidates.filter(
    (c) => c.status === "SHORTLISTED" || c.status === "SCREEN",
  ).length;
  const flaggedCount = candidates.filter((c) => c.keywordStuffingFlag).length;
  const topScore = total
    ? Math.max(...candidates.map((c) => c.overallScore))
    : null;
  const avgScore = total
    ? Math.round(
        candidates.reduce((sum, c) => sum + c.overallScore, 0) / total,
      )
    : null;
  // Rule-of-thumb estimate: ~7 min per manual initial resume review
  const estHoursSaved = ((total * 7) / 60).toFixed(1);

  const topCandidates = [...candidates]
    .sort((a, b) => b.overallScore - a.overallScore)
    .slice(0, 3);

  return (
    <div className="space-y-6 max-w-6xl">
      {/* KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-2xl bg-white border border-slate-200 p-5 shadow-2xs">
          <div className="flex items-center justify-between text-slate-500">
            <span className="text-xs font-semibold">Screened Resumes</span>
            <Users className="w-4 h-4 text-[#0D9488]" />
          </div>
          <div className="font-mono text-3xl font-bold text-slate-950 mt-2">
            {total}
          </div>
          <div className="text-[11px] text-slate-500 mt-1">
            {avgScore !== null ? `Avg match: ${avgScore}/100` : "Upload CVs to start"}
          </div>
        </div>

        <div className="rounded-2xl bg-white border border-slate-200 p-5 shadow-2xs">
          <div className="flex items-center justify-between text-slate-500">
            <span className="text-xs font-semibold">Strong Matches</span>
            <CheckCircle2 className="w-4 h-4 text-[#0D9488]" />
          </div>
          <div className="font-mono text-3xl font-bold text-[#0F766E] mt-2">
            {strongCount}
          </div>
          <div className="text-[11px] text-slate-500 mt-1">
            {topScore !== null
              ? `Top score: ${topScore}/100`
              : "Score threshold: 78+"}
          </div>
        </div>

        <div className="rounded-2xl bg-white border border-slate-200 p-5 shadow-2xs">
          <div className="flex items-center justify-between text-slate-500">
            <span className="text-xs font-semibold">Shortlist &amp; Screen</span>
            <Target className="w-4 h-4 text-sky-600" />
          </div>
          <div className="font-mono text-3xl font-bold text-slate-950 mt-2">
            {activeCount}
          </div>
          <div className="text-[11px] text-slate-500 mt-1">
            {flaggedCount > 0
              ? `${flaggedCount} flagged for stuffing/injection`
              : "No flags triggered"}
          </div>
        </div>

        <div className="rounded-2xl bg-[#0F172A] text-white p-5 shadow-2xs">
          <div className="flex items-center justify-between text-slate-300">
            <span className="text-xs font-semibold">Est. Time Saved</span>
            <Clock className="w-4 h-4 text-teal-300" />
          </div>
          <div className="font-mono text-3xl font-bold text-teal-300 mt-2">
            {estHoursSaved}h
          </div>
          <div className="text-[11px] text-slate-400 mt-1">
            Est. at ~7 min manual review / CV
          </div>
        </div>
      </div>

      {/* Main Split */}
      <div className="grid lg:grid-cols-12 gap-6 items-start">
        {/* Top Candidates */}
        <div className="lg:col-span-7 rounded-2xl bg-white border border-slate-200 p-6 shadow-2xs space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-bold text-slate-900">
                Top Ranked Candidates
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Click any candidate to inspect verbatim quotes, radar, and
                draft outreach.
              </p>
            </div>
            <button
              onClick={() => onNavigate("candidates")}
              className="inline-flex items-center gap-1 text-xs font-semibold text-[#0D9488] hover:text-[#0F766E] cursor-pointer shrink-0"
            >
              View all
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          {topCandidates.length === 0 ? (
            <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50 p-8 text-center space-y-3">
              <div className="w-11 h-11 rounded-2xl bg-white border border-slate-200 flex items-center justify-center mx-auto text-[#0D9488]">
                <Upload className="w-5 h-5" />
              </div>
              <div>
                <p className="text-sm font-semibold text-slate-900">
                  No resumes screened yet
                </p>
                <p className="text-xs text-slate-500 mt-1">
                  Upload PDF, DOCX, or TXT resumes to build an evidence-backed
                  shortlist.
                </p>
              </div>
              <button
                onClick={() => onNavigate("screen")}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#0D9488] hover:bg-[#0F766E] rounded-lg transition-colors cursor-pointer"
              >
                <Sparkles className="w-3.5 h-3.5" />
                Screen Resumes
              </button>
            </div>
          ) : (
            <div className="space-y-3">
              {topCandidates.map((candidate, idx) => {
                const tier = tierMeta(candidate.tier);
                const status = statusMeta(candidate.status);
                return (
                  <button
                    key={candidate.id}
                    type="button"
                    onClick={() => onSelectCandidate(candidate)}
                    className="w-full text-left rounded-xl border border-slate-200 hover:border-[#0D9488]/60 hover:bg-teal-50/20 p-4 transition-all cursor-pointer space-y-2.5"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-start gap-3 min-w-0">
                        <div className="w-9 h-9 rounded-lg bg-[#0F172A] text-teal-300 font-bold text-xs flex items-center justify-center shrink-0">
                          {candidate.blindScreened ? (
                            <EyeOff className="w-4 h-4" />
                          ) : (
                            getInitials(candidate.candidateName)
                          )}
                        </div>
                        <div className="min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="font-mono text-xs font-bold text-slate-400">
                              #{idx + 1}
                            </span>
                            <span className="text-sm font-bold text-slate-900 truncate">
                              {candidate.candidateName}
                            </span>
                            <span
                              className={`text-[10px] font-semibold px-2 py-0.5 rounded-full border ${status.classes}`}
                            >
                              {status.label}
                            </span>
                            {candidate.keywordStuffingFlag && (
                              <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full bg-[#FFE4E6] text-[#BE123C]">
                                <ShieldAlert className="w-3 h-3" />
                                Flagged
                              </span>
                            )}
                          </div>
                          <p className="text-xs text-slate-500 mt-1 line-clamp-1">
                            {candidate.summary}
                          </p>
                        </div>
                      </div>
                      <div
                        className={`px-2.5 py-1.5 rounded-lg font-mono font-bold text-sm shrink-0 ${tier.scoreClasses}`}
                      >
                        {candidate.overallScore}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Right: Pipeline Breakdown + Quick Actions */}
        <div className="lg:col-span-5 space-y-5">
          <div className="rounded-2xl bg-white border border-slate-200 p-6 shadow-2xs space-y-4">
            <h2 className="text-base font-bold text-slate-900">
              Pipeline Breakdown
            </h2>
            <div className="space-y-3">
              {PIPELINE_STAGES.map((stage) => {
                const count = candidates.filter(
                  (c) => c.status === stage.status,
                ).length;
                const pct = total > 0 ? Math.round((count / total) * 100) : 0;
                return (
                  <div key={stage.status} className="space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-medium text-slate-700">
                        {stage.label}
                      </span>
                      <span className="font-mono font-semibold text-slate-900">
                        {count}{" "}
                        <span className="text-slate-400 font-normal">
                          ({pct}%)
                        </span>
                      </span>
                    </div>
                    <div className="h-2 rounded-full bg-slate-100 overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-all ${stage.barColor}`}
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="rounded-2xl bg-white border border-slate-200 p-5 shadow-2xs space-y-3">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
              Quick Actions
            </h3>
            <div className="grid sm:grid-cols-2 gap-2.5">
              <button
                onClick={() => onNavigate("screen")}
                className="inline-flex items-center justify-center gap-2 px-3.5 py-2.5 rounded-xl bg-[#0D9488] hover:bg-[#0F766E] text-white text-xs font-semibold transition-colors cursor-pointer"
              >
                <Upload className="w-3.5 h-3.5" />
                Upload Resumes
              </button>
              <button
                onClick={() => onNavigate("rubric")}
                className="inline-flex items-center justify-center gap-2 px-3.5 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-semibold transition-colors cursor-pointer"
              >
                <Target className="w-3.5 h-3.5" />
                Adjust Rubric
              </button>
              {total > 0 && (
                <a
                  href={api.exportCsvUrl(job.id)}
                  className="sm:col-span-2 inline-flex items-center justify-center gap-2 px-3.5 py-2.5 rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-700 text-xs font-semibold transition-colors"
                >
                  <Download className="w-3.5 h-3.5" />
                  Export Ranked Shortlist CSV
                </a>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}