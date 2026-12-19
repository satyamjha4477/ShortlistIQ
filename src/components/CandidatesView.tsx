import { useEffect, useMemo, useState } from "react";
import {
  Calculator,
  Check,
  Download,
  EyeOff,
  Loader2,
  Mail,
  MapPin,
  Quote,
  RotateCcw,
  Scale,
  Search,
  ShieldAlert,
  Sparkles,
  Upload,
  Users,
  X,
} from "lucide-react";
import {
  STATUS_OPTIONS,
  api,
  getInitials,
  severityMeta,
  statusMeta,
  tierMeta,
} from "../lib/api";
import type { Candidate, CandidateStatus, CandidateTier, Job } from "../types";

interface CandidatesViewProps {
  job: Job;
  onSelectCandidate: (candidate: Candidate) => void;
  onCandidateUpdated: (candidate: Candidate) => void;
  onOpenScreen: () => void;
}

type SortKey =
  | "overallScore"
  | "skillsScore"
  | "experienceScore"
  | "projectsScore"
  | "communicationScore"
  | "createdAt";

export function CandidatesView({
  job,
  onSelectCandidate,
  onCandidateUpdated,
  onOpenScreen,
}: CandidatesViewProps) {
  const [search, setSearch] = useState("");
  const [tierFilter, setTierFilter] = useState<"ALL" | CandidateTier>("ALL");
  const [statusFilter, setStatusFilter] = useState<"ALL" | CandidateStatus>(
    "ALL",
  );
  const [minScore, setMinScore] = useState<number>(0);
  const [flaggedOnly, setFlaggedOnly] = useState(false);
  const [sortBy, setSortBy] = useState<SortKey>("overallScore");
  const [updatingId, setUpdatingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Side-by-side comparison state (2-3 candidates)
  const [compareIds, setCompareIds] = useState<string[]>([]);
  const [compareOpen, setCompareOpen] = useState(false);

  useEffect(() => {
    setCompareIds((prev) =>
      prev.filter((id) => job.candidates.some((c) => c.id === id)),
    );
  }, [job.id, job.candidates]);

  const weights = job.rubric.weights;

  const rankById = useMemo(() => {
    const sorted = [...job.candidates].sort(
      (a, b) => b.overallScore - a.overallScore,
    );
    const map = new Map<string, number>();
    sorted.forEach((c, idx) => map.set(c.id, idx + 1));
    return map;
  }, [job.candidates]);

  const compareCandidates = useMemo(
    () =>
      compareIds
        .map((id) => job.candidates.find((c) => c.id === id))
        .filter((c): c is Candidate => Boolean(c)),
    [compareIds, job.candidates],
  );

  const filtered = useMemo(() => {
    const query = search.trim().toLowerCase();

    return job.candidates
      .filter((c) => {
        if (tierFilter !== "ALL" && c.tier !== tierFilter) return false;
        if (statusFilter !== "ALL" && c.status !== statusFilter) return false;
        if (minScore > 0 && c.overallScore < minScore) return false;
        if (flaggedOnly && !c.keywordStuffingFlag) return false;

        if (!query) return true;
        const haystack = [
          c.candidateName,
          c.blindScreened ? "" : (c.email ?? ""),
          c.blindScreened ? "" : (c.location ?? ""),
          c.blindScreened ? "" : c.fileName,
          c.summary,
          ...c.strengths.map((s) => `${s.criterion} ${s.quote}`),
          ...c.gaps.map((g) => `${g.area} ${g.detail}`),
        ]
          .join(" ")
          .toLowerCase();
        return haystack.includes(query);
      })
      .sort((a, b) => {
        if (sortBy === "createdAt") {
          return (
            new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
          );
        }
        if (b[sortBy] !== a[sortBy]) return b[sortBy] - a[sortBy];
        return b.overallScore - a.overallScore;
      });
  }, [
    job.candidates,
    search,
    tierFilter,
    statusFilter,
    minScore,
    flaggedOnly,
    sortBy,
  ]);

  const hasActiveFilters =
    Boolean(search.trim()) ||
    tierFilter !== "ALL" ||
    statusFilter !== "ALL" ||
    minScore > 0 ||
    flaggedOnly;

  const flaggedCount = job.candidates.filter(
    (c) => c.keywordStuffingFlag,
  ).length;

  function resetFilters() {
    setSearch("");
    setTierFilter("ALL");
    setStatusFilter("ALL");
    setMinScore(0);
    setFlaggedOnly(false);
    setSortBy("overallScore");
  }

  function toggleCompare(candidateId: string) {
    setCompareIds((prev) => {
      if (prev.includes(candidateId)) {
        return prev.filter((id) => id !== candidateId);
      }
      if (prev.length >= 3) {
        return [...prev.slice(1), candidateId];
      }
      return [...prev, candidateId];
    });
  }

  async function handleInlineStatus(
    candidateId: string,
    nextStatus: CandidateStatus,
  ) {
    setUpdatingId(candidateId);
    setError(null);
    try {
      const { candidate } = await api.updateCandidate(candidateId, {
        status: nextStatus,
      });
      onCandidateUpdated(candidate);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to update status.",
      );
    } finally {
      setUpdatingId(null);
    }
  }

  if (job.candidates.length === 0) {
    return (
      <div className="max-w-3xl rounded-2xl bg-white border border-dashed border-slate-300 p-12 text-center space-y-4">
        <div className="w-12 h-12 rounded-2xl bg-teal-50 border border-teal-200 text-[#0D9488] flex items-center justify-center mx-auto">
          <Users className="w-6 h-6" />
        </div>
        <div>
          <h2 className="text-lg font-bold text-slate-900">
            No candidates screened yet
          </h2>
          <p className="text-sm text-slate-500 mt-1 max-w-md mx-auto">
            Upload PDF, DOCX, or TXT resumes to rank candidates against the{" "}
            <span className="font-semibold text-slate-700">{job.title}</span>{" "}
            rubric with verbatim evidence quotes.
          </p>
        </div>
        <button
          onClick={onOpenScreen}
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#0D9488] hover:bg-[#0F766E] text-white text-sm font-semibold transition-colors cursor-pointer"
        >
          <Sparkles className="w-4 h-4" />
          Upload &amp; Screen Resumes
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-5 max-w-6xl">
      {/* Filter & Search Toolbar */}
      <div className="rounded-2xl bg-white border border-slate-200 p-4 shadow-2xs space-y-3">
        <div className="flex flex-col lg:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search name, skill, resume quote, or gap..."
              className="w-full rounded-xl border border-slate-300 bg-slate-50 pl-10 pr-4 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#0D9488] focus:bg-white focus:outline-none focus:ring-2 focus:ring-teal-500/20"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              value={tierFilter}
              onChange={(e) =>
                setTierFilter(e.target.value as "ALL" | CandidateTier)
              }
              aria-label="Filter by match tier"
              className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 focus:border-[#0D9488] focus:outline-none cursor-pointer"
            >
              <option value="ALL">All Tiers</option>
              <option value="STRONG_MATCH">Strong Match (78+)</option>
              <option value="POTENTIAL">Potential (55–77)</option>
              <option value="WEAK">Weak Fit (&lt;55)</option>
            </select>

            <select
              value={minScore}
              onChange={(e) => setMinScore(Number(e.target.value))}
              aria-label="Filter by minimum score"
              className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 focus:border-[#0D9488] focus:outline-none cursor-pointer"
            >
              <option value={0}>Min Score: Any</option>
              <option value={80}>Score 80+</option>
              <option value={70}>Score 70+</option>
              <option value={60}>Score 60+</option>
            </select>

            <select
              value={statusFilter}
              onChange={(e) =>
                setStatusFilter(e.target.value as "ALL" | CandidateStatus)
              }
              aria-label="Filter by pipeline stage"
              className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 focus:border-[#0D9488] focus:outline-none cursor-pointer"
            >
              <option value="ALL">All Stages</option>
              {STATUS_OPTIONS.map((opt) => (
                <option key={opt} value={opt}>
                  {statusMeta(opt).label}
                </option>
              ))}
            </select>

            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as SortKey)}
              aria-label="Sort candidates"
              className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 focus:border-[#0D9488] focus:outline-none cursor-pointer"
            >
              <option value="overallScore">Sort: Overall Match</option>
              <option value="skillsScore">Sort: Skills</option>
              <option value="experienceScore">Sort: Experience</option>
              <option value="projectsScore">Sort: Projects</option>
              <option value="communicationScore">Sort: Communication</option>
              <option value="createdAt">Sort: Recently Added</option>
            </select>

            <button
              type="button"
              onClick={() => setFlaggedOnly((v) => !v)}
              className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border text-xs font-semibold transition-colors cursor-pointer ${
                flaggedOnly
                  ? "bg-[#FFE4E6] text-[#BE123C] border-rose-300"
                  : "bg-white text-slate-700 border-slate-300 hover:bg-slate-50"
              }`}
            >
              <ShieldAlert className="w-3.5 h-3.5" />
              Flagged ({flaggedCount})
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100 text-xs">
          <div className="flex flex-wrap items-center gap-3 text-slate-500">
            <span>
              Showing{" "}
              <span className="font-mono font-bold text-slate-900">
                {filtered.length}
              </span>{" "}
              of{" "}
              <span className="font-mono font-bold text-slate-900">
                {job.candidates.length}
              </span>{" "}
              candidates
            </span>
            <span className="hidden sm:inline-flex items-center gap-1 font-mono text-[11px] text-slate-500 bg-slate-50 border border-slate-200 px-2 py-0.5 rounded-md">
              <Calculator className="w-3 h-3 text-[#0D9488]" />
              Weights: Skills {weights.skills}% · Exp {weights.experience}% ·
              Proj {weights.projects}% · Comm {weights.communication}%
            </span>
            {hasActiveFilters && (
              <button
                type="button"
                onClick={resetFilters}
                className="inline-flex items-center gap-1 font-semibold text-[#0D9488] hover:text-[#0F766E] cursor-pointer"
              >
                <RotateCcw className="w-3 h-3" />
                Clear filters
              </button>
            )}
          </div>

          <div className="flex items-center gap-2">
            <a
              href={api.exportCsvUrl(job.id)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-50 font-semibold transition-colors"
            >
              <Download className="w-3.5 h-3.5" />
              CSV
            </a>
            <button
              type="button"
              onClick={onOpenScreen}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#0D9488] hover:bg-[#0F766E] text-white font-semibold transition-colors cursor-pointer"
            >
              <Upload className="w-3.5 h-3.5" />
              Add Resumes
            </button>
          </div>
        </div>
      </div>

      {/* Compare Selection Tray */}
      {compareCandidates.length > 0 && (
        <div className="rounded-2xl bg-[#0F172A] text-white px-4 py-3 flex flex-wrap items-center justify-between gap-3 shadow-md">
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span className="inline-flex items-center gap-1.5 font-semibold text-teal-300">
              <Scale className="w-4 h-4" />
              Compare ({compareCandidates.length}/3):
            </span>
            {compareCandidates.map((c) => (
              <span
                key={c.id}
                className="inline-flex items-center gap-1.5 bg-slate-800 border border-slate-700 px-2.5 py-1 rounded-lg font-medium"
              >
                {c.candidateName}
                <span className="font-mono text-teal-300 font-bold">
                  {c.overallScore}
                </span>
                <button
                  type="button"
                  onClick={() => toggleCompare(c.id)}
                  className="text-slate-400 hover:text-white cursor-pointer"
                  aria-label={`Remove ${c.candidateName} from comparison`}
                >
                  <X className="w-3 h-3" />
                </button>
              </span>
            ))}
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setCompareIds([])}
              className="px-2.5 py-1.5 text-xs font-semibold text-slate-300 hover:text-white cursor-pointer"
            >
              Clear
            </button>
            <button
              type="button"
              disabled={compareCandidates.length < 2}
              onClick={() => setCompareOpen(true)}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-[#0D9488] hover:bg-teal-500 text-white text-xs font-semibold transition-colors cursor-pointer disabled:opacity-40"
            >
              <Scale className="w-3.5 h-3.5" />
              {compareCandidates.length < 2
                ? "Select 1 more to compare"
                : `Compare ${compareCandidates.length} Side-by-Side`}
            </button>
          </div>
        </div>
      )}

      {error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs font-medium text-rose-700">
          {error}
        </div>
      )}

      {/* Candidate Cards */}
      {filtered.length === 0 ? (
        <div className="rounded-2xl bg-white border border-slate-200 p-10 text-center space-y-2">
          <p className="text-sm font-semibold text-slate-800">
            No candidates match your current filters.
          </p>
          <button
            type="button"
            onClick={resetFilters}
            className="text-xs font-semibold text-[#0D9488] hover:text-[#0F766E] cursor-pointer"
          >
            Reset filters
          </button>
        </div>
      ) : (
        <div className="space-y-3.5">
          {filtered.map((candidate) => {
            const rank = rankById.get(candidate.id) ?? 1;
            const tier = tierMeta(candidate.tier);
            const status = statusMeta(candidate.status);
            const topStrength = candidate.strengths[0];
            const criticalGaps = candidate.gaps.filter(
              (g) => g.severity === "CRITICAL",
            ).length;
            const isCompared = compareIds.includes(candidate.id);

            return (
              <article
                key={candidate.id}
                onClick={() => onSelectCandidate(candidate)}
                className={`rounded-2xl bg-white border p-5 shadow-2xs hover:shadow-md transition-all cursor-pointer space-y-4 ${
                  isCompared
                    ? "border-[#0D9488] ring-2 ring-teal-500/20"
                    : candidate.keywordStuffingFlag
                      ? "border-rose-200 hover:border-rose-300"
                      : "border-slate-200 hover:border-[#0D9488]/60"
                }`}
              >
                {/* Header Row */}
                <div className="flex flex-col md:flex-row md:items-start justify-between gap-4">
                  <div className="flex items-start gap-3.5 min-w-0">
                    <div className="flex flex-col items-center gap-1 shrink-0">
                      <span className="font-mono text-[11px] font-bold text-slate-400">
                        #{rank}
                      </span>
                      <div
                        className={`w-10 h-10 rounded-xl font-bold text-xs flex items-center justify-center ${
                          candidate.keywordStuffingFlag
                            ? "bg-rose-100 text-rose-700 border border-rose-200"
                            : "bg-[#0F172A] text-teal-300"
                        }`}
                      >
                        {candidate.blindScreened ? (
                          <EyeOff className="w-4 h-4" />
                        ) : (
                          getInitials(candidate.candidateName)
                        )}
                      </div>
                    </div>

                    <div className="min-w-0 space-y-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <h3 className="text-base font-bold text-slate-900">
                          {candidate.candidateName}
                        </h3>
                        <span
                          className={`text-[11px] font-semibold px-2 py-0.5 rounded-full border ${tier.pillClasses}`}
                        >
                          {tier.label}
                        </span>
                        {candidate.blindScreened && (
                          <span className="inline-flex items-center gap-1 text-[10px] font-semibold px-2 py-0.5 rounded-full bg-slate-100 text-slate-600 border border-slate-200">
                            <EyeOff className="w-3 h-3" />
                            Blind
                          </span>
                        )}
                        {candidate.keywordStuffingFlag && (
                          <span className="inline-flex items-center gap-1 text-[11px] font-bold px-2 py-0.5 rounded-full bg-[#FFE4E6] text-[#BE123C] border border-rose-200">
                            <ShieldAlert className="w-3 h-3" />
                            Flagged
                          </span>
                        )}
                        {criticalGaps > 0 && !candidate.keywordStuffingFlag && (
                          <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-rose-50 text-rose-700 border border-rose-200">
                            {criticalGaps} critical gap
                            {criticalGaps === 1 ? "" : "s"}
                          </span>
                        )}
                        {candidate.draftEmailBody && (
                          <span className="inline-flex items-center gap-1 text-[10px] font-semibold px-2 py-0.5 rounded-full bg-teal-50 text-[#0F766E] border border-teal-200">
                            <Mail className="w-3 h-3" />
                            Draft saved
                          </span>
                        )}
                      </div>

                      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-500">
                        {!candidate.blindScreened && candidate.location && (
                          <span className="inline-flex items-center gap-1">
                            <MapPin className="w-3 h-3 text-slate-400" />
                            {candidate.location}
                          </span>
                        )}
                        {!candidate.blindScreened && candidate.email && (
                          <span className="inline-flex items-center gap-1">
                            <Mail className="w-3 h-3 text-slate-400" />
                            {candidate.email}
                          </span>
                        )}
                        <span className="font-mono text-[11px] text-slate-400 truncate max-w-[200px]">
                          {candidate.blindScreened
                            ? "Redacted file"
                            : candidate.fileName}
                        </span>
                      </div>

                      <p className="text-xs text-slate-600 leading-relaxed pt-1 max-w-3xl">
                        {candidate.summary}
                      </p>
                    </div>
                  </div>

                  {/* Score + Compare Toggle + Inline Status */}
                  <div
                    className="flex md:flex-col items-center md:items-end justify-between gap-2 shrink-0"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => toggleCompare(candidate.id)}
                        className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border text-[11px] font-semibold transition-colors cursor-pointer ${
                          isCompared
                            ? "bg-teal-50 text-[#0F766E] border-teal-300"
                            : "bg-white text-slate-600 border-slate-200 hover:bg-slate-50"
                        }`}
                        title="Select up to 3 candidates to compare side by side"
                      >
                        {isCompared ? (
                          <Check className="w-3.5 h-3.5 text-[#0D9488]" />
                        ) : (
                          <Scale className="w-3.5 h-3.5 text-slate-400" />
                        )}
                        {isCompared ? "Selected" : "Compare"}
                      </button>

                      <div
                        className={`inline-flex items-baseline gap-1 px-3 py-1.5 rounded-xl font-mono font-bold text-lg shadow-xs ${tier.scoreClasses}`}
                      >
                        {candidate.overallScore}
                        <span className="text-[11px] font-medium opacity-80">
                          /100
                        </span>
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5">
                      {updatingId === candidate.id && (
                        <Loader2 className="w-3.5 h-3.5 animate-spin text-[#0D9488]" />
                      )}
                      <select
                        value={candidate.status}
                        onChange={(e) =>
                          handleInlineStatus(
                            candidate.id,
                            e.target.value as CandidateStatus,
                          )
                        }
                        disabled={updatingId === candidate.id}
                        aria-label={`Pipeline status for ${candidate.candidateName}`}
                        className={`text-[11px] font-semibold px-2.5 py-1 rounded-lg border cursor-pointer focus:outline-none ${status.classes}`}
                      >
                        {STATUS_OPTIONS.map((opt) => (
                          <option
                            key={opt}
                            value={opt}
                            className="text-slate-900 bg-white"
                          >
                            {statusMeta(opt).label}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                </div>

                {/* 4-Axis Mini Bars + Transparent Score Math */}
                <div className="pt-3 border-t border-slate-100 space-y-2.5">
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                    {[
                      {
                        label: "Skills",
                        weight: weights.skills,
                        value: candidate.skillsScore,
                      },
                      {
                        label: "Experience",
                        weight: weights.experience,
                        value: candidate.experienceScore,
                      },
                      {
                        label: "Projects",
                        weight: weights.projects,
                        value: candidate.projectsScore,
                      },
                      {
                        label: "Comm.",
                        weight: weights.communication,
                        value: candidate.communicationScore,
                      },
                    ].map((axis) => (
                      <div key={axis.label} className="space-y-1">
                        <div className="flex items-center justify-between text-[11px]">
                          <span className="font-medium text-slate-500">
                            {axis.label}{" "}
                            <span className="font-mono text-[10px] text-slate-400">
                              ({axis.weight}%)
                            </span>
                          </span>
                          <span className="font-mono font-bold text-slate-800">
                            {axis.value}
                          </span>
                        </div>
                        <div className="h-1.5 rounded-full bg-slate-100 overflow-hidden">
                          <div
                            className={`h-full rounded-full ${
                              axis.value >= 78
                                ? "bg-[#0D9488]"
                                : axis.value >= 55
                                  ? "bg-amber-500"
                                  : "bg-rose-500"
                            }`}
                            style={{ width: `${axis.value}%` }}
                          />
                        </div>
                      </div>
                    ))}
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-mono text-slate-500 bg-slate-50 border border-slate-200/70 rounded-lg px-2.5 py-1.5">
                    <Calculator className="w-3 h-3 text-[#0D9488] shrink-0" />
                    <span className="font-sans font-semibold text-slate-600">
                      Score math:
                    </span>
                    <span>
                      {candidate.skillsScore}×{weights.skills}% +{" "}
                      {candidate.experienceScore}×{weights.experience}% +{" "}
                      {candidate.projectsScore}×{weights.projects}% +{" "}
                      {candidate.communicationScore}×{weights.communication}% =
                    </span>
                    <span className="font-bold text-[#0F766E]">
                      {candidate.overallScore}/100
                    </span>
                  </div>
                </div>

                {/* Evidence Preview Quote */}
                {topStrength && (
                  <div className="flex items-start justify-between gap-4 pt-1">
                    <blockquote className="flex items-start gap-2 pl-3 border-l-2 border-[#0D9488] text-xs text-slate-600 italic leading-relaxed line-clamp-2">
                      <Quote className="w-3.5 h-3.5 text-[#0D9488] shrink-0 mt-0.5" />
                      <span>&ldquo;{topStrength.quote}&rdquo;</span>
                    </blockquote>
                    <span className="hidden sm:inline-flex text-[11px] font-semibold text-[#0D9488] whitespace-nowrap shrink-0 mt-0.5">
                      Inspect details →
                    </span>
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}

      {/* Side-by-Side Candidate Comparison Modal */}
      {compareOpen && compareCandidates.length >= 2 && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setCompareOpen(false)}
        >
          <div
            className="bg-white rounded-2xl border border-slate-200 shadow-2xl w-full max-w-6xl max-h-[90vh] flex flex-col overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="bg-[#0F172A] px-6 py-4 flex items-center justify-between gap-4">
              <div>
                <div className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-teal-300">
                  <Scale className="w-3.5 h-3.5" />
                  Side-by-Side Comparison
                </div>
                <h2 className="text-base font-bold text-white mt-0.5">
                  Comparing {compareCandidates.length} Candidates for {job.title}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setCompareOpen(false)}
                className="p-2 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 cursor-pointer"
                aria-label="Close comparison"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="overflow-y-auto p-6">
              <div
                className={`grid gap-4 ${
                  compareCandidates.length === 2
                    ? "md:grid-cols-2"
                    : "md:grid-cols-3"
                }`}
              >
                {compareCandidates.map((c) => {
                  const tier = tierMeta(c.tier);
                  const status = statusMeta(c.status);
                  const maxOverall = Math.max(
                    ...compareCandidates.map((x) => x.overallScore),
                  );
                  const isTopPick = c.overallScore === maxOverall;

                  return (
                    <div
                      key={c.id}
                      className={`rounded-2xl border p-5 flex flex-col justify-between gap-4 ${
                        isTopPick
                          ? "border-[#0D9488] bg-teal-50/20"
                          : "border-slate-200 bg-white"
                      }`}
                    >
                      <div className="space-y-4">
                        {/* Candidate Header */}
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <div className="flex items-center gap-1.5 flex-wrap">
                              <h3 className="text-base font-bold text-slate-900">
                                {c.candidateName}
                              </h3>
                              {isTopPick && (
                                <span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded-full bg-[#CCFBF1] text-[#0F766E] border border-teal-200">
                                  Top Score
                                </span>
                              )}
                            </div>
                            <div className="flex items-center gap-1.5 mt-1 flex-wrap">
                              <span
                                className={`text-[10px] font-semibold px-2 py-0.5 rounded-full border ${tier.pillClasses}`}
                              >
                                {tier.label}
                              </span>
                              <span
                                className={`text-[10px] font-semibold px-2 py-0.5 rounded-full border ${status.classes}`}
                              >
                                {status.label}
                              </span>
                            </div>
                          </div>
                          <div
                            className={`px-2.5 py-1 rounded-xl font-mono font-bold text-base shrink-0 ${tier.scoreClasses}`}
                          >
                            {c.overallScore}
                            <span className="text-[10px] opacity-80">/100</span>
                          </div>
                        </div>

                        {/* Axis Breakdown */}
                        <div className="space-y-2 rounded-xl bg-slate-50 border border-slate-200/80 p-3">
                          {(
                            [
                              {
                                label: "Skills",
                                weight: weights.skills,
                                value: c.skillsScore,
                                key: "skillsScore" as const,
                              },
                              {
                                label: "Experience",
                                weight: weights.experience,
                                value: c.experienceScore,
                                key: "experienceScore" as const,
                              },
                              {
                                label: "Projects",
                                weight: weights.projects,
                                value: c.projectsScore,
                                key: "projectsScore" as const,
                              },
                              {
                                label: "Comm.",
                                weight: weights.communication,
                                value: c.communicationScore,
                                key: "communicationScore" as const,
                              },
                            ]
                          ).map((axis) => {
                            const bestInRow = Math.max(
                              ...compareCandidates.map((x) => x[axis.key]),
                            );
                            const winsRow = axis.value === bestInRow;
                            return (
                              <div key={axis.label} className="space-y-1">
                                <div className="flex items-center justify-between text-[11px]">
                                  <span className="text-slate-600 font-medium">
                                    {axis.label} ({axis.weight}%)
                                  </span>
                                  <span
                                    className={`font-mono font-bold ${
                                      winsRow
                                        ? "text-[#0F766E]"
                                        : "text-slate-700"
                                    }`}
                                  >
                                    {axis.value}
                                    {winsRow ? " ★" : ""}
                                  </span>
                                </div>
                                <div className="h-1.5 rounded-full bg-slate-200 overflow-hidden">
                                  <div
                                    className={`h-full rounded-full ${
                                      axis.value >= 78
                                        ? "bg-[#0D9488]"
                                        : axis.value >= 55
                                          ? "bg-amber-500"
                                          : "bg-rose-500"
                                    }`}
                                    style={{ width: `${axis.value}%` }}
                                  />
                                </div>
                              </div>
                            );
                          })}
                        </div>

                        {/* Summary */}
                        <p className="text-xs text-slate-600 leading-relaxed">
                          {c.summary}
                        </p>

                        {/* Top Verbatim Evidence */}
                        <div className="space-y-2">
                          <h4 className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                            Top Resume Evidence
                          </h4>
                          {c.strengths.slice(0, 2).map((s, idx) => (
                            <div
                              key={idx}
                              className="rounded-xl bg-teal-50/50 border border-teal-200/70 p-2.5 space-y-1"
                            >
                              <div className="text-[11px] font-bold text-[#0F766E]">
                                {s.criterion}
                              </div>
                              <p className="text-[11px] text-slate-700 italic leading-relaxed">
                                &ldquo;{s.quote}&rdquo;
                              </p>
                            </div>
                          ))}
                        </div>

                        {/* Gaps */}
                        <div className="space-y-1.5">
                          <h4 className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                            Key Gaps ({c.gaps.length})
                          </h4>
                          {c.gaps.length === 0 ? (
                            <p className="text-xs text-slate-500">
                              No major gaps flagged.
                            </p>
                          ) : (
                            c.gaps.slice(0, 3).map((g, idx) => (
                              <div
                                key={idx}
                                className="flex items-start justify-between gap-2 text-[11px] rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5"
                              >
                                <span className="text-slate-700 font-medium">
                                  {g.area}
                                </span>
                                <span
                                  className={`text-[9px] font-bold px-1.5 py-0.5 rounded border shrink-0 ${severityMeta(g.severity)}`}
                                >
                                  {g.severity}
                                </span>
                              </div>
                            ))
                          )}
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() => {
                          setCompareOpen(false);
                          onSelectCandidate(c);
                        }}
                        className="w-full py-2 rounded-xl bg-[#0F172A] hover:bg-slate-800 text-white text-xs font-semibold transition-colors cursor-pointer"
                      >
                        Inspect Full Profile →
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}