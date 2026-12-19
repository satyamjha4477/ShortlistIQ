import { useEffect, useState } from "react";
import {
  AlertTriangle,
  Check,
  Copy,
  ExternalLink,
  EyeOff,
  FileText,
  Loader2,
  Mail,
  MapPin,
  MessageSquare,
  Phone,
  Quote,
  Save,
  ShieldAlert,
  Sparkles,
  Trash2,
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
import type { Candidate, CandidateStatus } from "../types";
import { RadarChart } from "./RadarChart";

interface CandidateDrawerProps {
  candidate: Candidate | null;
  onClose: () => void;
  onUpdated: (candidate: Candidate) => void;
  onDeleted: (candidateId: string) => void;
}

type DrawerTab = "evidence" | "interview" | "email" | "raw";
type EmailType = "INTERVIEW" | "REJECTION" | "CLARIFICATION";
type EmailTone = "WARM" | "PROFESSIONAL" | "DIRECT";

export function CandidateDrawer({
  candidate,
  onClose,
  onUpdated,
  onDeleted,
}: CandidateDrawerProps) {
  const [tab, setTab] = useState<DrawerTab>("evidence");
  const [notes, setNotes] = useState("");
  const [savingNotes, setSavingNotes] = useState(false);
  const [notesSaved, setNotesSaved] = useState(false);
  const [updatingStatus, setUpdatingStatus] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Email drafter state
  const [emailType, setEmailType] = useState<EmailType>("INTERVIEW");
  const [emailTone, setEmailTone] = useState<EmailTone>("WARM");
  const [interviewDetails, setInterviewDetails] = useState("");
  const [draftingEmail, setDraftingEmail] = useState(false);
  const [subject, setSubject] = useState("");
  const [body, setBody] = useState("");
  const [copiedEmail, setCopiedEmail] = useState(false);
  const [copiedRaw, setCopiedRaw] = useState(false);

  useEffect(() => {
    if (!candidate) return;
    setTab("evidence");
    setNotes(candidate.recruiterNotes ?? "");
    setNotesSaved(false);
    setConfirmDelete(false);
    setError(null);
    setEmailType(
      candidate.draftEmailType ??
        (candidate.status === "REJECTED" || candidate.tier === "WEAK"
          ? "REJECTION"
          : candidate.tier === "POTENTIAL"
            ? "CLARIFICATION"
            : "INTERVIEW"),
    );
    setSubject(candidate.draftEmailSubject ?? "");
    setBody(candidate.draftEmailBody ?? "");
    setCopiedEmail(false);
    setCopiedRaw(false);
  }, [candidate?.id]);

  useEffect(() => {
    if (!candidate) return;
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [candidate, onClose]);

  if (!candidate) return null;

  const tier = tierMeta(candidate.tier);
  const status = statusMeta(candidate.status);
  const mailtoHref = candidate.email
    ? `mailto:${encodeURIComponent(candidate.email)}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`
    : null;

  async function handleStatusChange(nextStatus: CandidateStatus) {
    if (!candidate) return;
    setUpdatingStatus(true);
    setError(null);
    try {
      const { candidate: updated } = await api.updateCandidate(candidate.id, {
        status: nextStatus,
      });
      onUpdated(updated);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to update status.",
      );
    } finally {
      setUpdatingStatus(false);
    }
  }

  async function handleSaveNotes() {
    if (!candidate) return;
    setSavingNotes(true);
    setNotesSaved(false);
    setError(null);
    try {
      const { candidate: updated } = await api.updateCandidate(candidate.id, {
        recruiterNotes: notes,
      });
      onUpdated(updated);
      setNotesSaved(true);
      setTimeout(() => setNotesSaved(false), 2500);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save notes.");
    } finally {
      setSavingNotes(false);
    }
  }

  async function handleDraftEmail() {
    if (!candidate) return;
    setDraftingEmail(true);
    setError(null);
    try {
      const res = await api.draftEmail(candidate.id, {
        type: emailType,
        tone: emailTone,
        interviewDetails: interviewDetails.trim() || undefined,
      });
      setSubject(res.draft.subject);
      setBody(res.draft.body);
      onUpdated(res.candidate);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to draft email.");
    } finally {
      setDraftingEmail(false);
    }
  }

  async function handleCopyEmail() {
    await navigator.clipboard.writeText(`Subject: ${subject}\n\n${body}`);
    setCopiedEmail(true);
    setTimeout(() => setCopiedEmail(false), 2000);
  }

  async function handleCopyRaw() {
    if (!candidate) return;
    await navigator.clipboard.writeText(candidate.rawText);
    setCopiedRaw(true);
    setTimeout(() => setCopiedRaw(false), 2000);
  }

  async function handleDelete() {
    if (!candidate) return;
    setDeleting(true);
    setError(null);
    try {
      await api.deleteCandidate(candidate.id);
      onDeleted(candidate.id);
      onClose();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to remove candidate.",
      );
      setDeleting(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-slate-950/50 backdrop-blur-[1px]"
      onClick={onClose}
    >
      <aside
        className="w-full max-w-2xl bg-white h-full shadow-2xl border-l border-slate-200 flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
        aria-label={`Candidate details for ${candidate.candidateName}`}
      >
        {/* Drawer Header */}
        <div className="bg-[#0F172A] text-white px-6 py-5 shrink-0">
          <div className="flex items-start justify-between gap-4">
            <div className="flex items-start gap-3.5 min-w-0">
              <div className="w-11 h-11 rounded-xl bg-teal-500/20 border border-teal-400/30 text-teal-200 font-bold text-sm flex items-center justify-center shrink-0">
                {candidate.blindScreened ? (
                  <EyeOff className="w-5 h-5" />
                ) : (
                  getInitials(candidate.candidateName)
                )}
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <h2 className="text-lg font-bold text-white truncate">
                    {candidate.candidateName}
                  </h2>
                  {candidate.blindScreened && (
                    <span className="inline-flex items-center gap-1 text-[11px] font-semibold px-2 py-0.5 rounded-full bg-slate-800 text-teal-300 border border-slate-700">
                      <EyeOff className="w-3 h-3" />
                      Blind
                    </span>
                  )}
                  {candidate.keywordStuffingFlag && (
                    <span className="inline-flex items-center gap-1 text-[11px] font-semibold px-2 py-0.5 rounded-full bg-rose-500/20 text-rose-200 border border-rose-400/40">
                      <ShieldAlert className="w-3 h-3" />
                      Flagged
                    </span>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-x-4 gap-y-1 mt-1.5 text-xs text-slate-300">
                  {candidate.email && (
                    <span className="inline-flex items-center gap-1 truncate">
                      <Mail className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                      {candidate.email}
                    </span>
                  )}
                  {candidate.phone && (
                    <span className="inline-flex items-center gap-1">
                      <Phone className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                      {candidate.phone}
                    </span>
                  )}
                  {!candidate.blindScreened && candidate.location && (
                    <span className="inline-flex items-center gap-1">
                      <MapPin className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                      {candidate.location}
                    </span>
                  )}
                </div>
              </div>
            </div>

            <div className="flex items-center gap-3 shrink-0">
              <div className="text-right">
                <div
                  className={`inline-flex items-baseline gap-1 px-3 py-1 rounded-lg font-mono font-bold text-lg ${tier.scoreClasses}`}
                >
                  {candidate.overallScore}
                  <span className="text-[11px] font-medium opacity-80">/100</span>
                </div>
                <div className="text-[10px] font-semibold text-slate-300 mt-1 uppercase tracking-wide">
                  {tier.label}
                </div>
              </div>
              <button
                onClick={onClose}
                className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors cursor-pointer"
                aria-label="Close drawer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
          </div>

          {/* Pipeline Status Control Row */}
          <div className="mt-4 pt-4 border-t border-slate-800 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <label
                htmlFor="drawer-status-select"
                className="text-xs font-medium text-slate-400"
              >
                Pipeline stage
              </label>
              <select
                id="drawer-status-select"
                value={candidate.status}
                onChange={(e) =>
                  handleStatusChange(e.target.value as CandidateStatus)
                }
                disabled={updatingStatus}
                className={`text-xs font-semibold px-2.5 py-1.5 rounded-lg border cursor-pointer focus:outline-none ${status.classes}`}
              >
                {STATUS_OPTIONS.map((opt) => (
                  <option key={opt} value={opt} className="text-slate-900 bg-white">
                    {statusMeta(opt).label}
                  </option>
                ))}
              </select>
              {updatingStatus && (
                <Loader2 className="w-3.5 h-3.5 animate-spin text-teal-300" />
              )}
            </div>

            <div className="flex items-center gap-2 text-xs text-slate-400">
              <FileText className="w-3.5 h-3.5" />
              <span className="truncate max-w-[180px] font-mono">
                {candidate.blindScreened ? "Redacted file" : candidate.fileName}
              </span>
            </div>
          </div>
        </div>

        {/* Sub-navigation Tabs */}
        <div className="border-b border-slate-200 bg-white px-6 flex items-center gap-1 overflow-x-auto shrink-0">
          {(
            [
              { id: "evidence", label: "Evidence & Fit" },
              {
                id: "interview",
                label: `Interview (${candidate.interviewQuestions.length})`,
              },
              { id: "email", label: "Email Draft" },
              { id: "raw", label: "Raw Resume" },
            ] as Array<{ id: DrawerTab; label: string }>
          ).map((item) => (
            <button
              key={item.id}
              onClick={() => setTab(item.id)}
              className={`px-3.5 py-3 text-xs font-semibold border-b-2 transition-colors whitespace-nowrap cursor-pointer ${
                tab === item.id
                  ? "border-[#0D9488] text-[#0F766E]"
                  : "border-transparent text-slate-500 hover:text-slate-800"
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>

        {/* Error Alert */}
        {error && (
          <div className="mx-6 mt-4 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-700">
            {error}
          </div>
        )}

        {/* Drawer Scroll Content */}
        <div className="flex-1 overflow-y-auto px-6 py-5 space-y-6 bg-[#F8FAFC]">
          {/* Flagged Banner */}
          {candidate.keywordStuffingFlag && (
            <div className="rounded-xl border border-rose-200 bg-[#FFE4E6]/70 p-4 flex items-start gap-3">
              <ShieldAlert className="w-5 h-5 text-[#BE123C] shrink-0 mt-0.5" />
              <div>
                <h3 className="text-sm font-bold text-[#9F1239]">
                  Potential Keyword Stuffing / Prompt Injection Detected
                </h3>
                <p className="text-xs text-[#BE123C] mt-1 leading-relaxed">
                  {candidate.keywordStuffingNote ||
                    "Unverified buzzwords or prompt-override language detected in resume text."}
                </p>
              </div>
            </div>
          )}

          {candidate.parseWarning && (
            <div className="rounded-xl border border-amber-200 bg-amber-50 p-3.5 flex items-start gap-2.5">
              <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
              <p className="text-xs text-amber-900 leading-relaxed">
                {candidate.parseWarning}
              </p>
            </div>
          )}

          {tab === "evidence" && (
            <>
              {/* Executive Summary */}
              <div className="rounded-xl bg-white border border-slate-200 p-4">
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                  AI Screening Summary
                </h3>
                <p className="text-sm text-slate-800 mt-2 leading-relaxed">
                  {candidate.summary}
                </p>
              </div>

              {/* 4-Axis Radar + Breakdown */}
              <div className="rounded-xl bg-white border border-slate-200 p-4">
                <div className="flex items-center justify-between mb-2">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                    4-Axis Score Profile
                  </h3>
                  <span className="text-[11px] font-mono text-slate-400">
                    Weighted overall: {candidate.overallScore}/100
                  </span>
                </div>
                <RadarChart
                  skills={candidate.skillsScore}
                  experience={candidate.experienceScore}
                  projects={candidate.projectsScore}
                  communication={candidate.communicationScore}
                />
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 mt-2 pt-3 border-t border-slate-100">
                  {[
                    { label: "Skills", score: candidate.skillsScore },
                    { label: "Experience", score: candidate.experienceScore },
                    { label: "Projects", score: candidate.projectsScore },
                    {
                      label: "Comm.",
                      score: candidate.communicationScore,
                    },
                  ].map((axis) => (
                    <div
                      key={axis.label}
                      className="rounded-lg bg-slate-50 border border-slate-200/80 px-3 py-2 text-center"
                    >
                      <div className="text-[11px] font-medium text-slate-500">
                        {axis.label}
                      </div>
                      <div className="font-mono text-sm font-bold text-slate-900 mt-0.5">
                        {axis.score}
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Verbatim Strengths */}
              <div className="space-y-3">
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                  Verified Strengths &amp; Quotes ({candidate.strengths.length})
                </h3>
                {candidate.strengths.map((item, idx) => (
                  <div
                    key={`${item.criterion}-${idx}`}
                    className="rounded-xl bg-white border border-slate-200 p-4 space-y-2.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-semibold text-slate-900">
                        {item.criterion}
                      </span>
                      <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-[#CCFBF1] text-[#0F766E]">
                        Evidence
                      </span>
                    </div>
                    <blockquote className="pl-3 border-l-2 border-[#0D9488] bg-teal-50/40 rounded-r-lg py-2 pr-3 text-xs text-slate-700 italic leading-relaxed flex items-start gap-2">
                      <Quote className="w-3.5 h-3.5 text-[#0D9488] shrink-0 mt-0.5" />
                      <span>&ldquo;{item.quote}&rdquo;</span>
                    </blockquote>
                    <p className="text-xs text-slate-600 leading-relaxed">
                      {item.assessment}
                    </p>
                  </div>
                ))}
              </div>

              {/* Gaps */}
              <div className="space-y-3">
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                  Identified Gaps ({candidate.gaps.length})
                </h3>
                {candidate.gaps.length === 0 ? (
                  <div className="rounded-xl bg-white border border-slate-200 p-4 text-xs text-slate-600">
                    No significant gaps flagged against the current rubric.
                  </div>
                ) : (
                  candidate.gaps.map((gap, idx) => (
                    <div
                      key={`${gap.area}-${idx}`}
                      className="rounded-xl bg-white border border-slate-200 p-4"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-sm font-semibold text-slate-900">
                          {gap.area}
                        </span>
                        <span
                          className={`text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full border ${severityMeta(gap.severity)}`}
                        >
                          {gap.severity}
                        </span>
                      </div>
                      <p className="text-xs text-slate-600 mt-1.5 leading-relaxed">
                        {gap.detail}
                      </p>
                    </div>
                  ))
                )}
              </div>

              {/* Recruiter Notes */}
              <div className="rounded-xl bg-white border border-slate-200 p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                    Recruiter Notes
                  </h3>
                  {notesSaved && (
                    <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#0F766E]">
                      <Check className="w-3.5 h-3.5" />
                      Saved
                    </span>
                  )}
                </div>
                <textarea
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  rows={3}
                  placeholder="Add hiring manager feedback, compensation expectations, or follow-up notes..."
                  className="w-full rounded-xl border border-slate-300 bg-slate-50 px-3 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#0D9488] focus:bg-white focus:outline-none focus:ring-2 focus:ring-teal-500/20"
                />
                <div className="flex justify-end">
                  <button
                    onClick={handleSaveNotes}
                    disabled={savingNotes}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-[#0F172A] hover:bg-slate-800 rounded-lg transition-colors cursor-pointer disabled:opacity-60"
                  >
                    {savingNotes ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <Save className="w-3.5 h-3.5" />
                    )}
                    Save Notes
                  </button>
                </div>
              </div>
            </>
          )}

          {tab === "interview" && (
            <div className="space-y-4">
              <div className="rounded-xl bg-teal-50/70 border border-teal-200 p-4">
                <h3 className="text-sm font-bold text-[#0F766E] flex items-center gap-2">
                  <MessageSquare className="w-4 h-4" />
                  Tailored Interview Guide
                </h3>
                <p className="text-xs text-teal-900/80 mt-1">
                  Questions generated specifically to validate{" "}
                  <span className="font-semibold">{candidate.candidateName}</span>
                  &rsquo;s claims and probe key rubric gaps.
                </p>
              </div>

              {candidate.interviewQuestions.map((iq, idx) => (
                <div
                  key={idx}
                  className="rounded-xl bg-white border border-slate-200 p-5 space-y-3"
                >
                  <div className="flex items-start gap-3">
                    <span className="w-6 h-6 rounded-lg bg-[#0F172A] text-teal-300 font-mono text-xs font-bold flex items-center justify-center shrink-0 mt-0.5">
                      {idx + 1}
                    </span>
                    <div className="space-y-2 flex-1">
                      <p className="text-sm font-semibold text-slate-900 leading-relaxed">
                        {iq.question}
                      </p>
                      <div className="flex flex-wrap gap-2">
                        <span className="text-[11px] font-medium px-2.5 py-1 rounded-lg bg-slate-100 text-slate-700">
                          <span className="font-bold">Targets:</span>{" "}
                          {iq.targets}
                        </span>
                      </div>
                      <div className="rounded-lg bg-slate-50 border border-slate-200/80 px-3 py-2 text-xs text-slate-600 leading-relaxed">
                        <span className="font-bold text-slate-800">
                          What strong answers cover:
                        </span>{" "}
                        {iq.lookFor}
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}

          {tab === "email" && (
            <div className="space-y-4">
              <div className="rounded-xl bg-white border border-slate-200 p-5 space-y-4">
                <div className="grid sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-bold uppercase tracking-wider text-slate-500 mb-1.5">
                      Email Type
                    </label>
                    <select
                      value={emailType}
                      onChange={(e) => setEmailType(e.target.value as EmailType)}
                      className="w-full rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-sm font-medium text-slate-900 focus:border-[#0D9488] focus:bg-white focus:outline-none"
                    >
                      <option value="INTERVIEW">Interview Invite</option>
                      <option value="CLARIFICATION">
                        Clarification Follow-Up
                      </option>
                      <option value="REJECTION">Respectful Rejection</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-bold uppercase tracking-wider text-slate-500 mb-1.5">
                      Tone
                    </label>
                    <select
                      value={emailTone}
                      onChange={(e) => setEmailTone(e.target.value as EmailTone)}
                      className="w-full rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-sm font-medium text-slate-900 focus:border-[#0D9488] focus:bg-white focus:outline-none"
                    >
                      <option value="WARM">Warm &amp; Human</option>
                      <option value="PROFESSIONAL">Professional</option>
                      <option value="DIRECT">Direct &amp; Concise</option>
                    </select>
                  </div>
                </div>

                {emailType === "INTERVIEW" && (
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                      Scheduling / Next Step Details (Optional)
                    </label>
                    <input
                      type="text"
                      value={interviewDetails}
                      onChange={(e) => setInterviewDetails(e.target.value)}
                      placeholder="e.g. 30-min call this Thursday or Friday afternoon IST"
                      className="w-full rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#0D9488] focus:bg-white focus:outline-none"
                    />
                  </div>
                )}

                <button
                  onClick={handleDraftEmail}
                  disabled={draftingEmail}
                  className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold text-white bg-[#0D9488] hover:bg-[#0F766E] rounded-xl transition-colors cursor-pointer disabled:opacity-70"
                >
                  {draftingEmail ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      Drafting Email...
                    </>
                  ) : (
                    <>
                      <Sparkles className="w-4 h-4" />
                      {body ? "Regenerate Draft" : "Generate AI Email Draft"}
                    </>
                  )}
                </button>
              </div>

              {(subject || body) && (
                <div className="rounded-xl bg-white border border-slate-200 p-5 space-y-3">
                  <div>
                    <label className="block text-xs font-bold uppercase tracking-wider text-slate-500 mb-1">
                      Subject
                    </label>
                    <input
                      type="text"
                      value={subject}
                      onChange={(e) => setSubject(e.target.value)}
                      className="w-full rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-sm font-semibold text-slate-900 focus:border-[#0D9488] focus:bg-white focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold uppercase tracking-wider text-slate-500 mb-1">
                      Body
                    </label>
                    <textarea
                      value={body}
                      onChange={(e) => setBody(e.target.value)}
                      rows={9}
                      className="w-full rounded-lg border border-slate-300 bg-slate-50 px-3 py-2.5 text-sm text-slate-800 leading-relaxed focus:border-[#0D9488] focus:bg-white focus:outline-none"
                    />
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
                    <span className="text-[11px] text-slate-400">
                      Internal numeric scores are automatically omitted from
                      drafts.
                    </span>
                    <div className="flex items-center gap-2">
                      <button
                        onClick={handleCopyEmail}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors cursor-pointer"
                      >
                        {copiedEmail ? (
                          <>
                            <Check className="w-3.5 h-3.5 text-[#0D9488]" />
                            Copied
                          </>
                        ) : (
                          <>
                            <Copy className="w-3.5 h-3.5" />
                            Copy Email
                          </>
                        )}
                      </button>
                      {mailtoHref && (
                        <a
                          href={mailtoHref}
                          className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-[#0F172A] hover:bg-slate-800 rounded-lg transition-colors"
                        >
                          <ExternalLink className="w-3.5 h-3.5" />
                          Open in Mail
                        </a>
                      )}
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}

          {tab === "raw" && (
            <div className="rounded-xl bg-white border border-slate-200 overflow-hidden">
              <div className="px-4 py-3 border-b border-slate-200 flex items-center justify-between bg-slate-50">
                <span className="text-xs font-mono font-semibold text-slate-600 truncate">
                  {candidate.blindScreened ? "Redacted file" : candidate.fileName}
                </span>
                <button
                  onClick={handleCopyRaw}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 hover:text-slate-900 cursor-pointer"
                >
                  {copiedRaw ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-[#0D9488]" />
                      Copied
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" />
                      Copy Text
                    </>
                  )}
                </button>
              </div>
              <pre className="p-4 text-xs text-slate-700 whitespace-pre-wrap font-mono leading-relaxed max-h-[540px] overflow-y-auto">
                {candidate.rawText}
              </pre>
            </div>
          )}
        </div>

        {/* Drawer Footer */}
        <div className="border-t border-slate-200 bg-white px-6 py-3.5 flex items-center justify-between shrink-0">
          {!confirmDelete ? (
            <button
              onClick={() => setConfirmDelete(true)}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500 hover:text-rose-600 transition-colors cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
              Remove candidate
            </button>
          ) : (
            <div className="flex items-center gap-2">
              <span className="text-xs font-semibold text-rose-700">
                Delete permanently?
              </span>
              <button
                onClick={handleDelete}
                disabled={deleting}
                className="px-2.5 py-1 text-xs font-semibold text-white bg-rose-600 hover:bg-rose-700 rounded-lg cursor-pointer disabled:opacity-60"
              >
                {deleting ? "Deleting..." : "Confirm"}
              </button>
              <button
                onClick={() => setConfirmDelete(false)}
                className="px-2.5 py-1 text-xs font-semibold text-slate-600 hover:bg-slate-100 rounded-lg cursor-pointer"
              >
                Cancel
              </button>
            </div>
          )}

          <button
            onClick={onClose}
            className="px-4 py-1.5 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors cursor-pointer"
          >
            Close
          </button>
        </div>
      </aside>
    </div>
  );
}