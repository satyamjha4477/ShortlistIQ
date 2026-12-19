import { useEffect, useMemo, useState, type ReactNode } from "react";
import {
  AlertTriangle,
  Check,
  Copy,
  FileText,
  Globe2,
  Loader2,
  Plus,
  RotateCcw,
  Save,
  ShieldCheck,
  Sparkles,
  Target,
  Trash2,
} from "lucide-react";
import { api, fitMeta } from "../lib/api";
import type { Job, Rubric, Weights } from "../types";

interface JobRubricViewProps {
  job: Job;
  onJobUpdated: (job: Job) => void;
}

type SubTab = "posting" | "platforms" | "rubric";

function renderInlineBold(text: string): ReactNode[] {
  const parts = text.split(/(\*\*[^*]+\*\*)/g);
  return parts.map((part, idx) => {
    if (part.startsWith("**") && part.endsWith("**") && part.length > 4) {
      return (
        <strong key={idx} className="font-semibold text-slate-900">
          {part.slice(2, -2)}
        </strong>
      );
    }
    return <span key={idx}>{part}</span>;
  });
}

function PostingMarkdown({ body }: { body: string }) {
  const lines = body.split("\n");
  const blocks: ReactNode[] = [];
  let bullets: string[] = [];

  function flushBullets(keyPrefix: string) {
    if (bullets.length === 0) return;
    blocks.push(
      <ul
        key={`${keyPrefix}-ul`}
        className="space-y-1.5 pl-5 list-disc marker:text-[#0D9488] text-sm text-slate-700 leading-relaxed"
      >
        {bullets.map((item, i) => (
          <li key={i}>{renderInlineBold(item)}</li>
        ))}
      </ul>,
    );
    bullets = [];
  }

  lines.forEach((rawLine, idx) => {
    const line = rawLine.trim();
    if (!line) {
      flushBullets(`empty-${idx}`);
      return;
    }

    if (line.startsWith("### ")) {
      flushBullets(`h3-${idx}`);
      blocks.push(
        <h4
          key={`h3-${idx}`}
          className="text-sm font-bold text-slate-900 pt-2"
        >
          {line.slice(4)}
        </h4>,
      );
      return;
    }

    if (line.startsWith("## ") || line.startsWith("# ")) {
      flushBullets(`h2-${idx}`);
      const content = line.startsWith("## ") ? line.slice(3) : line.slice(2);
      blocks.push(
        <h3
          key={`h2-${idx}`}
          className="text-base font-bold text-slate-950 pt-3 first:pt-0"
        >
          {content}
        </h3>,
      );
      return;
    }

    if (line.startsWith("- ") || line.startsWith("* ")) {
      bullets.push(line.slice(2));
      return;
    }

    flushBullets(`p-${idx}`);
    blocks.push(
      <p key={`p-${idx}`} className="text-sm text-slate-700 leading-relaxed">
        {renderInlineBold(line)}
      </p>,
    );
  });

  flushBullets("end");
  return <div className="space-y-2.5">{blocks}</div>;
}

function normalizeLocalWeights(w: Weights): Weights {
  const total = w.skills + w.experience + w.projects + w.communication;
  if (!Number.isFinite(total) || total <= 0) {
    return { skills: 35, experience: 25, projects: 25, communication: 15 };
  }
  const skills = Math.round((w.skills / total) * 100);
  const experience = Math.round((w.experience / total) * 100);
  const projects = Math.round((w.projects / total) * 100);
  const communication = Math.max(0, 100 - skills - experience - projects);
  return { skills, experience, projects, communication };
}

export function JobRubricView({ job, onJobUpdated }: JobRubricViewProps) {
  const [subTab, setSubTab] = useState<SubTab>("rubric");
  const [copiedPosting, setCopiedPosting] = useState(false);
  const [showRawJd, setShowRawJd] = useState(false);

  // Editable rubric draft
  const [draft, setDraft] = useState<Rubric>(() =>
    JSON.parse(JSON.stringify(job.rubric)),
  );
  const [saving, setSaving] = useState(false);
  const [savedBanner, setSavedBanner] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [newItemInputs, setNewItemInputs] = useState({
    mustHaves: "",
    niceToHaves: "",
    redFlags: "",
  });

  useEffect(() => {
    setDraft(JSON.parse(JSON.stringify(job.rubric)));
    setSavedBanner(false);
    setError(null);
  }, [job.id, job.updatedAt]);

  const rawWeightTotal =
    draft.weights.skills +
    draft.weights.experience +
    draft.weights.projects +
    draft.weights.communication;

  const normalizedPreview = useMemo(
    () => normalizeLocalWeights(draft.weights),
    [draft.weights],
  );

  const isDirty = useMemo(
    () => JSON.stringify(draft) !== JSON.stringify(job.rubric),
    [draft, job.rubric],
  );

  async function handleCopyPosting() {
    const fullText = `# ${job.postingHeadline}\n\n${job.postingBody}`;
    await navigator.clipboard.writeText(fullText);
    setCopiedPosting(true);
    setTimeout(() => setCopiedPosting(false), 2000);
  }

  function updateWeight(key: keyof Weights, value: number) {
    setDraft((prev) => ({
      ...prev,
      weights: { ...prev.weights, [key]: Math.max(0, Math.min(100, value)) },
    }));
    setSavedBanner(false);
  }

  function addListItem(field: "mustHaves" | "niceToHaves" | "redFlags") {
    const val = newItemInputs[field].trim();
    if (!val) return;
    setDraft((prev) => ({
      ...prev,
      [field]: [...prev[field], val],
    }));
    setNewItemInputs((prev) => ({ ...prev, [field]: "" }));
    setSavedBanner(false);
  }

  function removeListItem(
    field: "mustHaves" | "niceToHaves" | "redFlags",
    index: number,
  ) {
    setDraft((prev) => {
      if (field === "mustHaves" && prev.mustHaves.length <= 1) return prev;
      return {
        ...prev,
        [field]: prev[field].filter((_, i) => i !== index),
      };
    });
    setSavedBanner(false);
  }

  async function handleSaveRubric() {
    if (!draft.roleSummary.trim()) {
      setError("Role summary cannot be empty.");
      return;
    }
    if (draft.mustHaves.length === 0) {
      setError("Keep at least 1 must-have criterion.");
      return;
    }
    setSaving(true);
    setError(null);
    setSavedBanner(false);
    try {
      const normalized = normalizeLocalWeights(draft.weights);
      const payload: Rubric = {
        ...draft,
        roleSummary: draft.roleSummary.trim(),
        mustHaves: draft.mustHaves.map((s) => s.trim()).filter(Boolean),
        niceToHaves: draft.niceToHaves.map((s) => s.trim()).filter(Boolean),
        redFlags: draft.redFlags.map((s) => s.trim()).filter(Boolean),
        weights: normalized,
      };
      const { job: updated } = await api.updateRubric(job.id, payload);
      onJobUpdated(updated);
      setDraft(JSON.parse(JSON.stringify(updated.rubric)));
      setSavedBanner(true);
      setTimeout(() => setSavedBanner(false), 3000);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to save rubric changes.",
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-6 max-w-5xl">
      {/* Top Tab Strip */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex rounded-xl bg-white border border-slate-200 p-1 shadow-2xs">
          {(
            [
              { id: "rubric", label: "Screening Rubric", icon: Target },
              { id: "posting", label: "Job Posting", icon: FileText },
              {
                id: "platforms",
                label: `Platforms (${job.platforms.length})`,
                icon: Globe2,
              },
            ] as const
          ).map((item) => (
            <button
              key={item.id}
              onClick={() => setSubTab(item.id)}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                subTab === item.id
                  ? "bg-[#0F172A] text-white"
                  : "text-slate-600 hover:text-slate-900 hover:bg-slate-50"
              }`}
            >
              <item.icon className="w-3.5 h-3.5" />
              {item.label}
            </button>
          ))}
        </div>

        {subTab === "rubric" && isDirty && (
          <span className="text-xs font-semibold text-amber-700 bg-amber-50 border border-amber-200 px-3 py-1.5 rounded-lg">
            Unsaved rubric changes — save to re-rank candidates
          </span>
        )}
      </div>

      {/* Screening Rubric Editor */}
      {subTab === "rubric" && (
        <div className="grid lg:grid-cols-12 gap-6 items-start">
          {/* Left: Weights */}
          <div className="lg:col-span-5 rounded-2xl bg-white border border-slate-200 p-6 shadow-2xs space-y-5">
            <div className="flex items-start justify-between gap-2">
              <div>
                <h3 className="text-base font-bold text-slate-900">
                  Live Scoring Weights
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Saving re-scores all {job.candidates.length} candidate
                  {job.candidates.length === 1 ? "" : "s"} instantly.
                </p>
              </div>
              <span
                className={`text-xs font-mono font-bold px-2.5 py-1 rounded-lg border shrink-0 ${
                  rawWeightTotal === 100
                    ? "bg-[#CCFBF1] text-[#0F766E] border-teal-200"
                    : "bg-amber-50 text-amber-800 border-amber-200"
                }`}
              >
                {rawWeightTotal}%
              </span>
            </div>

            <div className="space-y-4">
              {(
                [
                  {
                    key: "skills" as const,
                    label: "Technical & Core Skills",
                  },
                  {
                    key: "experience" as const,
                    label: "Relevant Experience",
                  },
                  {
                    key: "projects" as const,
                    label: "Shipped Projects & Impact",
                  },
                  {
                    key: "communication" as const,
                    label: "Communication & Clarity",
                  },
                ]
              ).map((axis) => (
                <div key={axis.key} className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-slate-800">
                      {axis.label}
                    </span>
                    <div className="flex items-center gap-2 font-mono">
                      {rawWeightTotal !== 100 && (
                        <span className="text-[10px] text-slate-400">
                          → {normalizedPreview[axis.key]}%
                        </span>
                      )}
                      <span className="font-bold text-[#0F766E] w-9 text-right">
                        {draft.weights[axis.key]}%
                      </span>
                    </div>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={80}
                    step={5}
                    value={draft.weights[axis.key]}
                    onChange={(e) =>
                      updateWeight(axis.key, Number(e.target.value))
                    }
                    className="w-full accent-[#0D9488] cursor-pointer"
                  />
                </div>
              ))}
            </div>

            {rawWeightTotal !== 100 && (
              <div className="rounded-xl bg-amber-50 border border-amber-200 px-3 py-2 text-[11px] text-amber-900 flex items-center justify-between gap-2">
                <span>Auto-normalizes to 100% on save.</span>
                <button
                  type="button"
                  onClick={() =>
                    setDraft((prev) => ({
                      ...prev,
                      weights: normalizeLocalWeights(prev.weights),
                    }))
                  }
                  className="font-bold underline cursor-pointer shrink-0"
                >
                  Normalize now
                </button>
              </div>
            )}

            {error && (
              <div className="rounded-xl bg-rose-50 border border-rose-200 px-3 py-2 text-xs font-medium text-rose-700">
                {error}
              </div>
            )}

            {savedBanner && (
              <div className="rounded-xl bg-teal-50 border border-teal-200 px-3 py-2 text-xs font-semibold text-[#0F766E] flex items-center gap-1.5">
                <Check className="w-4 h-4" />
                Rubric saved and candidates re-ranked.
              </div>
            )}

            <div className="flex items-center gap-2 pt-2 border-t border-slate-100">
              <button
                type="button"
                onClick={handleSaveRubric}
                disabled={saving || !isDirty}
                className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-semibold text-white bg-[#0D9488] hover:bg-[#0F766E] rounded-xl transition-colors cursor-pointer disabled:opacity-50"
              >
                {saving ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Save className="w-4 h-4" />
                )}
                Save &amp; Re-Rank
              </button>
              <button
                type="button"
                onClick={() => {
                  setDraft(JSON.parse(JSON.stringify(job.rubric)));
                  setError(null);
                }}
                disabled={saving || !isDirty}
                className="p-2.5 rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-100 transition-colors cursor-pointer disabled:opacity-40"
                title="Reset changes"
              >
                <RotateCcw className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Right: Summary & Criteria Lists */}
          <div className="lg:col-span-7 space-y-5">
            <div className="rounded-2xl bg-white border border-slate-200 p-5 shadow-2xs space-y-2">
              <label className="text-xs font-bold uppercase tracking-wider text-slate-500">
                Role Summary
              </label>
              <textarea
                value={draft.roleSummary}
                onChange={(e) => {
                  setDraft((prev) => ({
                    ...prev,
                    roleSummary: e.target.value,
                  }));
                  setSavedBanner(false);
                }}
                rows={2}
                className="w-full rounded-xl border border-slate-300 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-900 focus:border-[#0D9488] focus:bg-white focus:outline-none focus:ring-2 focus:ring-teal-500/20"
              />
            </div>

            {(
              [
                {
                  field: "mustHaves" as const,
                  title: "Must-Have Criteria",
                  badge: "bg-[#CCFBF1] text-[#0F766E]",
                  max: 10,
                  placeholder: "Add a required skill or proof point...",
                },
                {
                  field: "niceToHaves" as const,
                  title: "Nice-to-Have Bonuses",
                  badge: "bg-sky-50 text-sky-700",
                  max: 10,
                  placeholder: "Add a bonus criterion...",
                },
                {
                  field: "redFlags" as const,
                  title: "Screening Red Flags",
                  badge: "bg-[#FFE4E6] text-[#BE123C]",
                  max: 8,
                  placeholder: "Add a warning signal to watch for...",
                },
              ]
            ).map((section) => (
              <div
                key={section.field}
                className="rounded-2xl bg-white border border-slate-200 p-5 shadow-2xs space-y-3"
              >
                <div className="flex items-center justify-between">
                  <h4 className="text-sm font-bold text-slate-900">
                    {section.title}
                  </h4>
                  <span
                    className={`text-[11px] font-mono font-bold px-2 py-0.5 rounded-full ${section.badge}`}
                  >
                    {draft[section.field].length}/{section.max}
                  </span>
                </div>

                <ul className="space-y-2">
                  {draft[section.field].map((item, idx) => (
                    <li
                      key={`${section.field}-${idx}`}
                      className="flex items-start justify-between gap-3 rounded-xl bg-slate-50 border border-slate-200/80 px-3.5 py-2 text-xs text-slate-800"
                    >
                      <span className="leading-relaxed">{item}</span>
                      <button
                        type="button"
                        onClick={() => removeListItem(section.field, idx)}
                        disabled={
                          section.field === "mustHaves" &&
                          draft.mustHaves.length <= 1
                        }
                        className="text-slate-400 hover:text-rose-600 cursor-pointer shrink-0 disabled:opacity-30"
                        aria-label="Remove item"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </li>
                  ))}
                </ul>

                {draft[section.field].length < section.max && (
                  <div className="flex gap-2 pt-1">
                    <input
                      type="text"
                      value={newItemInputs[section.field]}
                      onChange={(e) =>
                        setNewItemInputs((prev) => ({
                          ...prev,
                          [section.field]: e.target.value,
                        }))
                      }
                      onKeyDown={(e) => {
                        if (e.key === "Enter") {
                          e.preventDefault();
                          addListItem(section.field);
                        }
                      }}
                      placeholder={section.placeholder}
                      className="flex-1 rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 placeholder:text-slate-400 focus:border-[#0D9488] focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => addListItem(section.field)}
                      className="inline-flex items-center gap-1 px-3 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-xs font-semibold text-slate-800 transition-colors cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      Add
                    </button>
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Job Posting & Inclusive Audit */}
      {subTab === "posting" && (
        <div className="grid lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-8 rounded-2xl bg-white border border-slate-200 shadow-2xs overflow-hidden">
            <div className="bg-[#0F172A] px-6 py-5 flex flex-wrap items-start justify-between gap-4">
              <div className="space-y-1 max-w-xl">
                <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-teal-300">
                  <Sparkles className="w-3.5 h-3.5" />
                  Bias-Checked Job Posting
                </span>
                <h2 className="text-lg font-bold text-white leading-snug">
                  {job.postingHeadline}
                </h2>
              </div>
              <button
                type="button"
                onClick={handleCopyPosting}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-slate-900 bg-teal-300 hover:bg-teal-200 rounded-lg transition-colors cursor-pointer shrink-0"
              >
                {copiedPosting ? (
                  <>
                    <Check className="w-3.5 h-3.5" />
                    Copied Markdown
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5" />
                    Copy Posting
                  </>
                )}
              </button>
            </div>

            <div className="p-6">
              <PostingMarkdown body={job.postingBody} />
            </div>

            <div className="border-t border-slate-200 bg-slate-50 px-6 py-4">
              <button
                type="button"
                onClick={() => setShowRawJd((v) => !v)}
                className="text-xs font-semibold text-slate-600 hover:text-slate-900 cursor-pointer"
              >
                {showRawJd
                  ? "Hide original raw JD"
                  : "View original raw JD input"}
              </button>
              {showRawJd && (
                <pre className="mt-3 p-4 rounded-xl bg-white border border-slate-200 text-xs font-mono text-slate-700 whitespace-pre-wrap leading-relaxed max-h-72 overflow-y-auto">
                  {job.rawJd}
                </pre>
              )}
            </div>
          </div>

          <div className="lg:col-span-4 space-y-4">
            <div className="rounded-2xl bg-white border border-slate-200 p-5 shadow-2xs space-y-3">
              <div className="flex items-center gap-2">
                <ShieldCheck className="w-5 h-5 text-[#0D9488]" />
                <h3 className="text-sm font-bold text-slate-900">
                  Inclusive Language Notes
                </h3>
              </div>

              {job.inclusiveNotes.length === 0 ? (
                <p className="text-xs text-slate-600 leading-relaxed">
                  No major phrasing issues flagged in the original job
                  description.
                </p>
              ) : (
                <div className="space-y-3">
                  {job.inclusiveNotes.map((note, idx) => (
                    <div
                      key={idx}
                      className="rounded-xl border border-slate-200 bg-slate-50 p-3.5 space-y-2"
                    >
                      <div className="text-[11px] font-medium text-rose-700 line-through">
                        {note.original}
                      </div>
                      <div className="text-xs font-semibold text-[#0F766E]">
                        → {note.suggestion}
                      </div>
                      <p className="text-[11px] text-slate-600 leading-relaxed">
                        {note.reason}
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {job.companyContext && (
              <div className="rounded-2xl bg-white border border-slate-200 p-5 shadow-2xs space-y-1.5">
                <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                  Team Context
                </h4>
                <p className="text-xs text-slate-700 leading-relaxed">
                  {job.companyContext}
                </p>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Recommended Platforms */}
      {subTab === "platforms" && (
        <div className="space-y-4">
          <div className="rounded-2xl bg-white border border-slate-200 p-5 flex items-start gap-3">
            <AlertTriangle className="w-5 h-5 text-[#0D9488] shrink-0 mt-0.5 hidden" />
            <Globe2 className="w-5 h-5 text-[#0D9488] shrink-0 mt-0.5" />
            <div>
              <h3 className="text-sm font-bold text-slate-900">
                Recommended Publishing Channels for {job.title}
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Ranked by candidate density, role fit, and concrete posting tips
                tailored to this JD.
              </p>
            </div>
          </div>

          <div className="grid md:grid-cols-2 gap-4">
            {job.platforms.map((platform, idx) => (
              <div
                key={`${platform.name}-${idx}`}
                className="rounded-2xl bg-white border border-slate-200 p-5 shadow-2xs flex flex-col justify-between gap-4"
              >
                <div className="space-y-2.5">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h4 className="text-sm font-bold text-slate-900">
                        {platform.name}
                      </h4>
                      <span className="text-[11px] font-medium text-slate-500">
                        {platform.category}
                      </span>
                    </div>
                    <span
                      className={`text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full border shrink-0 ${fitMeta(platform.estimatedFit)}`}
                    >
                      {platform.estimatedFit} Fit
                    </span>
                  </div>
                  <p className="text-xs text-slate-600 leading-relaxed">
                    {platform.reason}
                  </p>
                </div>

                <div className="rounded-xl bg-teal-50/70 border border-teal-200/80 px-3.5 py-2.5 text-xs text-teal-950 leading-relaxed">
                  <span className="font-bold text-[#0F766E]">Posting tip:</span>{" "}
                  {platform.postingTip}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}