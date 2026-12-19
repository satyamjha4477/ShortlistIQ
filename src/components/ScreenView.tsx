import { useRef, useState } from "react";
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  EyeOff,
  FileText,
  FileUp,
  Loader2,
  Sparkles,
  Trash2,
  Upload,
} from "lucide-react";
import { api } from "../lib/api";
import type { Candidate, Job, ScreenBatchResponse } from "../types";

interface ScreenViewProps {
  job: Job;
  onCandidatesUpdated: (candidates: Candidate[]) => void;
  onOpenCandidates: () => void;
}

type InputMode = "files" | "text";

const ALLOWED_EXT = [".pdf", ".docx", ".txt", ".md"];

function isAllowedFile(file: File): boolean {
  const lower = file.name.toLowerCase();
  return ALLOWED_EXT.some((ext) => lower.endsWith(ext));
}

function formatSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function ScreenView({
  job,
  onCandidatesUpdated,
  onOpenCandidates,
}: ScreenViewProps) {
  const [mode, setMode] = useState<InputMode>("files");
  const [blindScreening, setBlindScreening] = useState(false);
  const [dragActive, setDragActive] = useState(false);
  const [files, setFiles] = useState<File[]>([]);
  const [pastedText, setPastedText] = useState("");
  const [pastedName, setPastedName] = useState("candidate_resume.txt");
  const [screening, setScreening] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [batchResult, setBatchResult] = useState<ScreenBatchResponse | null>(
    null,
  );
  const [singleAdded, setSingleAdded] = useState<Candidate | null>(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  function addFiles(incoming: FileList | File[]) {
    const valid: File[] = [];
    const rejected: string[] = [];

    for (const file of Array.from(incoming)) {
      if (!isAllowedFile(file)) {
        rejected.push(`${file.name} (unsupported format)`);
        continue;
      }
      if (file.size > 5 * 1024 * 1024) {
        rejected.push(`${file.name} (exceeds 5 MB)`);
        continue;
      }
      valid.push(file);
    }

    if (rejected.length > 0) {
      setError(`Skipped: ${rejected.join(", ")}`);
    } else {
      setError(null);
    }

    setFiles((prev) => {
      const seen = new Set(prev.map((f) => `${f.name}-${f.size}`));
      const next = [...prev];
      for (const f of valid) {
        const key = `${f.name}-${f.size}`;
        if (!seen.has(key) && next.length < 10) {
          next.push(f);
          seen.add(key);
        }
      }
      return next;
    });
  }

  function handleDrop(e: React.DragEvent) {
    e.preventDefault();
    setDragActive(false);
    if (e.dataTransfer.files?.length) {
      addFiles(e.dataTransfer.files);
    }
  }

  async function handleRunScreening() {
    setError(null);
    setBatchResult(null);
    setSingleAdded(null);

    if (mode === "files") {
      if (files.length === 0) {
        setError("Add at least one PDF, DOCX, or TXT resume first.");
        return;
      }
      setScreening(true);
      try {
        const result = await api.screenFiles(job.id, files, blindScreening);
        setBatchResult(result);
        onCandidatesUpdated(result.candidates);
        if (result.added.length > 0 || result.duplicates.length > 0) {
          setFiles([]);
        }
      } catch (err) {
        setError(
          err instanceof Error ? err.message : "Resume screening failed.",
        );
      } finally {
        setScreening(false);
      }
      return;
    }

    const trimmed = pastedText.trim();
    if (trimmed.length < 60) {
      setError("Paste at least 60 characters of resume text.");
      return;
    }
    setScreening(true);
    try {
      const res = await api.screenText(job.id, {
        text: trimmed,
        fileName: pastedName.trim() || "pasted_resume.txt",
        blindScreening,
      });
      setSingleAdded(res.candidate);
      onCandidatesUpdated(res.candidates);
      setPastedText("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Resume screening failed.");
    } finally {
      setScreening(false);
    }
  }

  return (
    <div className="space-y-6 max-w-5xl">
      <div className="grid lg:grid-cols-12 gap-6 items-start">
        {/* Left: Uploader / Text Input */}
        <div className="lg:col-span-8 rounded-2xl bg-white border border-slate-200 p-6 shadow-2xs space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-lg font-bold text-slate-900">
                Screen Resumes
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Evaluate up to 10 resumes per batch against{" "}
                <span className="font-semibold text-slate-700">{job.title}</span>
              </p>
            </div>

            <div className="inline-flex rounded-xl bg-slate-100 p-1">
              <button
                type="button"
                onClick={() => {
                  setMode("files");
                  setError(null);
                }}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                  mode === "files"
                    ? "bg-white text-slate-900 shadow-2xs"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                Upload Files
              </button>
              <button
                type="button"
                onClick={() => {
                  setMode("text");
                  setError(null);
                }}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                  mode === "text"
                    ? "bg-white text-slate-900 shadow-2xs"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                Paste Resume Text
              </button>
            </div>
          </div>

          {mode === "files" ? (
            <div className="space-y-4">
              <div
                onDragOver={(e) => {
                  e.preventDefault();
                  setDragActive(true);
                }}
                onDragLeave={() => setDragActive(false)}
                onDrop={handleDrop}
                onClick={() => fileInputRef.current?.click()}
                className={`rounded-2xl border-2 border-dashed p-8 text-center transition-colors cursor-pointer ${
                  dragActive
                    ? "border-[#0D9488] bg-teal-50/70"
                    : "border-slate-300 bg-slate-50/70 hover:border-[#0D9488]/60 hover:bg-teal-50/30"
                }`}
              >
                <input
                  ref={fileInputRef}
                  type="file"
                  multiple
                  accept=".pdf,.docx,.txt,.md"
                  className="hidden"
                  onChange={(e) => {
                    if (e.target.files?.length) {
                      addFiles(e.target.files);
                      e.target.value = "";
                    }
                  }}
                />
                <div className="w-12 h-12 rounded-2xl bg-white border border-slate-200 shadow-xs flex items-center justify-center mx-auto text-[#0D9488]">
                  <Upload className="w-6 h-6" />
                </div>
                <p className="text-sm font-semibold text-slate-900 mt-4">
                  Drag &amp; drop resumes here, or click to browse
                </p>
                <p className="text-xs text-slate-500 mt-1">
                  Supports PDF, DOCX, TXT, and MD · Max 5 MB per file · Up to 10
                  files at once
                </p>
              </div>

              {files.length > 0 && (
                <div className="space-y-2">
                  <div className="flex items-center justify-between text-xs font-semibold text-slate-600">
                    <span>Queued files ({files.length}/10)</span>
                    <button
                      type="button"
                      onClick={() => setFiles([])}
                      className="text-slate-400 hover:text-rose-600 cursor-pointer"
                    >
                      Clear all
                    </button>
                  </div>
                  <div className="divide-y divide-slate-100 rounded-xl border border-slate-200 bg-white overflow-hidden">
                    {files.map((file, idx) => (
                      <div
                        key={`${file.name}-${file.size}`}
                        className="px-3.5 py-2.5 flex items-center justify-between gap-3"
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <FileText className="w-4 h-4 text-[#0D9488] shrink-0" />
                          <span className="text-xs font-medium text-slate-800 truncate">
                            {file.name}
                          </span>
                          <span className="text-[11px] font-mono text-slate-400 shrink-0">
                            {formatSize(file.size)}
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={() =>
                            setFiles((prev) => prev.filter((_, i) => i !== idx))
                          }
                          disabled={screening}
                          className="p-1 text-slate-400 hover:text-rose-600 cursor-pointer disabled:opacity-40"
                          aria-label={`Remove ${file.name}`}
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          ) : (
            <div className="space-y-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Source Label
                </label>
                <input
                  type="text"
                  value={pastedName}
                  onChange={(e) => setPastedName(e.target.value)}
                  placeholder="e.g. aarav_resume.txt"
                  className="w-full rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-sm text-slate-900 focus:border-[#0D9488] focus:bg-white focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Resume Text
                </label>
                <textarea
                  value={pastedText}
                  onChange={(e) => setPastedText(e.target.value)}
                  rows={9}
                  placeholder="Paste full resume text here to test screening quickly or run prompt-injection checks..."
                  className="w-full rounded-xl border border-slate-300 bg-slate-50 px-3.5 py-3 text-xs font-mono text-slate-900 placeholder:text-slate-400 focus:border-[#0D9488] focus:bg-white focus:outline-none focus:ring-2 focus:ring-teal-500/20"
                />
              </div>
            </div>
          )}

          {/* Blind Screening Toggle */}
          <label className="flex items-start justify-between gap-4 rounded-xl border border-slate-200 bg-slate-50 px-4 py-3.5 cursor-pointer">
            <div className="flex items-start gap-3">
              <div className="w-8 h-8 rounded-lg bg-white border border-slate-200 flex items-center justify-center text-slate-700 shrink-0 mt-0.5">
                <EyeOff className="w-4 h-4" />
              </div>
              <div>
                <div className="text-sm font-semibold text-slate-900">
                  Blind Screening Mode
                </div>
                <p className="text-xs text-slate-500 mt-0.5 leading-relaxed">
                  Redacts header names, emails, phone numbers, social profile
                  links, and pronouns before sending resume text to Gemini.
                </p>
              </div>
            </div>
            <input
              type="checkbox"
              checked={blindScreening}
              onChange={(e) => setBlindScreening(e.target.checked)}
              className="mt-1 h-4 w-4 accent-[#0D9488] cursor-pointer shrink-0"
            />
          </label>

          {error && (
            <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-700 flex items-start gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          <div className="flex items-center justify-between gap-3 pt-1">
            <span className="text-xs text-slate-500">
              Duplicates are skipped automatically via SHA-256 content hash.
            </span>
            <button
              type="button"
              onClick={handleRunScreening}
              disabled={screening}
              className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-[#0D9488] hover:bg-[#0F766E] rounded-xl transition-colors shadow-sm cursor-pointer disabled:opacity-70 shrink-0"
            >
              {screening ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  Screening...
                </>
              ) : (
                <>
                  <Sparkles className="w-4 h-4" />
                  {mode === "files"
                    ? `Screen ${files.length > 0 ? `${files.length} ` : ""}Resume${files.length === 1 ? "" : "s"}`
                    : "Screen Pasted Text"}
                </>
              )}
            </button>
          </div>
        </div>

        {/* Right: Active Rubric Snapshot */}
        <div className="lg:col-span-4 rounded-2xl bg-[#0F172A] text-white p-5 space-y-5">
          <div>
            <span className="text-[11px] font-bold uppercase tracking-wider text-teal-300">
              Active Screening Rubric
            </span>
            <h3 className="text-sm font-bold text-white mt-1">{job.title}</h3>
            <p className="text-xs text-slate-300 mt-1.5 leading-relaxed">
              {job.rubric.roleSummary}
            </p>
          </div>

          <div className="space-y-2.5 pt-3 border-t border-slate-800">
            <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
              Scoring Weights
            </div>
            {(
              [
                { label: "Skills", value: job.rubric.weights.skills },
                { label: "Experience", value: job.rubric.weights.experience },
                { label: "Projects", value: job.rubric.weights.projects },
                {
                  label: "Communication",
                  value: job.rubric.weights.communication,
                },
              ] as const
            ).map((item) => (
              <div key={item.label} className="space-y-1">
                <div className="flex justify-between text-xs">
                  <span className="text-slate-300">{item.label}</span>
                  <span className="font-mono font-semibold text-teal-300">
                    {item.value}%
                  </span>
                </div>
                <div className="h-1.5 rounded-full bg-slate-800 overflow-hidden">
                  <div
                    className="h-full rounded-full bg-[#14B8A6]"
                    style={{ width: `${Math.min(100, item.value)}%` }}
                  />
                </div>
              </div>
            ))}
          </div>

          <div className="space-y-2 pt-3 border-t border-slate-800">
            <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
              Key Must-Haves ({job.rubric.mustHaves.length})
            </div>
            <ul className="space-y-1.5">
              {job.rubric.mustHaves.slice(0, 4).map((m, i) => (
                <li
                  key={i}
                  className="text-xs text-slate-300 flex items-start gap-2 leading-relaxed"
                >
                  <FileUp className="w-3.5 h-3.5 text-teal-400 shrink-0 mt-0.5 hidden" />
                  <span className="w-1.5 h-1.5 rounded-full bg-teal-400 shrink-0 mt-1.5" />
                  <span>{m}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>

      {/* Batch Result Card */}
      {batchResult && (
        <div className="rounded-2xl bg-white border border-slate-200 p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <CheckCircle2 className="w-5 h-5 text-[#0D9488]" />
              <h3 className="text-sm font-bold text-slate-900">
                Screening Batch Complete
              </h3>
            </div>
            <button
              onClick={onOpenCandidates}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-[#0F172A] hover:bg-slate-800 rounded-lg transition-colors cursor-pointer"
            >
              View Ranked Candidates
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="grid sm:grid-cols-3 gap-3 text-xs">
            <div className="rounded-xl bg-teal-50 border border-teal-200 p-3">
              <div className="font-mono text-lg font-bold text-[#0F766E]">
                {batchResult.added.length}
              </div>
              <div className="font-semibold text-teal-800">Screened &amp; Added</div>
            </div>
            <div className="rounded-xl bg-amber-50 border border-amber-200 p-3">
              <div className="font-mono text-lg font-bold text-amber-800">
                {batchResult.duplicates.length}
              </div>
              <div className="font-semibold text-amber-800">Duplicates Skipped</div>
            </div>
            <div className="rounded-xl bg-rose-50 border border-rose-200 p-3">
              <div className="font-mono text-lg font-bold text-rose-700">
                {batchResult.failed.length}
              </div>
              <div className="font-semibold text-rose-700">Failed</div>
            </div>
          </div>
          {batchResult.duplicates.length > 0 && (
            <div className="space-y-1 text-xs text-amber-800">
              <span className="font-semibold">Skipped duplicates:</span>{" "}
              <span className="font-mono">
                {batchResult.duplicates.map((item) => item.fileName).join(", ")}
              </span>
            </div>
          )}
          {batchResult.failed.length > 0 && (
            <div className="space-y-1 text-xs text-rose-700">
              {batchResult.failed.map((item) => (
                <div key={item.fileName}>
                  <span className="font-mono font-semibold">
                    {item.fileName}:
                  </span>{" "}
                  {item.error}
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Single Pasted Result Card */}
      {singleAdded && (
        <div className="rounded-2xl bg-white border border-teal-200 p-5 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="px-3 py-1.5 rounded-xl bg-[#0D9488] text-white font-mono font-bold text-sm">
              {singleAdded.overallScore}
            </div>
            <div>
              <div className="text-sm font-bold text-slate-900">
                {singleAdded.candidateName} screened and added
              </div>
              <div className="text-xs text-slate-500 mt-0.5">
                {singleAdded.keywordStuffingFlag
                  ? "Warning: Flagged for potential keyword stuffing or prompt injection."
                  : "Saved to candidate shortlist with verbatim evidence quotes."}
              </div>
            </div>
          </div>
          <button
            onClick={onOpenCandidates}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-[#0F172A] hover:bg-slate-800 rounded-lg transition-colors cursor-pointer"
          >
            Open Shortlist
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
      )}
    </div>
  );
}