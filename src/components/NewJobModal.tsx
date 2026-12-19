import { useEffect, useState } from "react";
import {
  CheckCircle2,
  FileText,
  Globe2,
  Loader2,
  ShieldCheck,
  Sparkles,
  Target,
  X,
} from "lucide-react";
import { api } from "../lib/api";
import type { Job } from "../types";

interface NewJobModalProps {
  open: boolean;
  onClose: () => void;
  onCreated: (job: Job) => void;
}

const SAMPLE_JD = `We are looking for a Product Designer (Remote) to design SaaS dashboards, AI agent workflows, and high-converting landing pages for a fast-paced creative tech team.

What you'll do:
- Design end-to-end UX flows, interactive Figma prototypes, and clean design systems.
- Partner closely with full-stack engineers to ship polished UI without losing speed.
- Translate messy user feedback and analytics into simple, intuitive interfaces.

Requirements:
- 2+ years designing B2B SaaS or web apps with a strong portfolio of shipped products.
- Mastery of Figma, responsive layouts, typography, and component tokens.
- Clear async written communication and ability to defend design decisions concisely.

Bonus:
- Experience with Tailwind CSS, basic HTML/CSS, or motion prototypes.
- Prior work on AI-assisted interfaces or data-dense analytics views.`;

export function NewJobModal({ open, onClose, onCreated }: NewJobModalProps) {
  const [rawJd, setRawJd] = useState("");
  const [companyContext, setCompanyContext] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    function handleKey(e: KeyboardEvent) {
      if (e.key === "Escape" && !submitting) {
        onClose();
      }
    }
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [open, submitting, onClose]);

  if (!open) return null;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const trimmed = rawJd.trim();
    if (trimmed.length < 40) {
      setError("Please paste at least 40 characters of job description.");
      return;
    }

    setError(null);
    setSubmitting(true);
    try {
      const { job } = await api.generateJob(trimmed, companyContext);
      setRawJd("");
      setCompanyContext("");
      onCreated(job);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to generate job kit.",
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-xs p-4"
      onClick={() => {
        if (!submitting) onClose();
      }}
    >
      <div
        className="w-full max-w-4xl rounded-2xl bg-white border border-slate-200 shadow-2xl overflow-hidden grid md:grid-cols-12 max-h-[90vh]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Left: Form */}
        <form
          onSubmit={handleSubmit}
          className="md:col-span-7 p-6 sm:p-7 flex flex-col overflow-y-auto"
        >
          <div className="flex items-start justify-between gap-4">
            <div>
              <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#0D9488]">
                <Sparkles className="w-3.5 h-3.5" />
                AI Job Generator
              </span>
              <h2 className="text-xl font-bold text-slate-900 mt-1">
                Create a new role
              </h2>
            </div>
            <button
              type="button"
              onClick={onClose}
              disabled={submitting}
              className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors cursor-pointer disabled:opacity-40"
              aria-label="Close modal"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          <div className="mt-5 space-y-4">
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label
                  htmlFor="raw-jd-input"
                  className="text-sm font-semibold text-slate-800"
                >
                  Raw Job Description <span className="text-rose-500">*</span>
                </label>
                <button
                  type="button"
                  onClick={() => {
                    setRawJd(SAMPLE_JD);
                    setCompanyContext(
                      "Remote-first creative engineering studio building SaaS and AI products.",
                    );
                    setError(null);
                  }}
                  className="text-xs font-semibold text-[#0D9488] hover:text-[#0F766E] cursor-pointer"
                >
                  Fill sample JD
                </button>
              </div>
              <textarea
                id="raw-jd-input"
                value={rawJd}
                onChange={(e) => setRawJd(e.target.value)}
                rows={9}
                placeholder="Paste your rough notes, requirements, or existing job description here..."
                className="w-full rounded-xl border border-slate-300 bg-slate-50/50 px-3.5 py-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#0D9488] focus:bg-white focus:outline-none focus:ring-2 focus:ring-teal-500/20 resize-y"
                disabled={submitting}
              />
              <div className="flex justify-between mt-1 text-[11px] text-slate-500">
                <span>Minimum 40 characters</span>
                <span className="font-mono">{rawJd.trim().length} chars</span>
              </div>
            </div>

            <div>
              <label
                htmlFor="company-context-input"
                className="block text-sm font-semibold text-slate-800 mb-1.5"
              >
                Company / Team Context{" "}
                <span className="text-xs font-normal text-slate-400">
                  (Optional)
                </span>
              </label>
              <input
                id="company-context-input"
                type="text"
                value={companyContext}
                onChange={(e) => setCompanyContext(e.target.value)}
                placeholder="e.g. 12-person remote marketing agency shipping AI automation tools"
                className="w-full rounded-xl border border-slate-300 bg-slate-50/50 px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#0D9488] focus:bg-white focus:outline-none focus:ring-2 focus:ring-teal-500/20"
                disabled={submitting}
              />
            </div>

            {error && (
              <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-700">
                {error}
              </div>
            )}
          </div>

          <div className="mt-6 flex items-center justify-end gap-2.5 pt-4 border-t border-slate-100">
            <button
              type="button"
              onClick={onClose}
              disabled={submitting}
              className="px-4 py-2.5 text-sm font-semibold text-slate-600 hover:text-slate-900 hover:bg-slate-100 rounded-xl transition-colors cursor-pointer disabled:opacity-40"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-[#0D9488] hover:bg-[#0F766E] rounded-xl transition-colors shadow-sm cursor-pointer disabled:opacity-70"
            >
              {submitting ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  Generating Job Kit...
                </>
              ) : (
                <>
                  <Sparkles className="w-4 h-4" />
                  Generate Posting &amp; Rubric
                </>
              )}
            </button>
          </div>
        </form>

        {/* Right: Preview Panel */}
        <div className="hidden md:flex md:col-span-5 bg-[#0F172A] text-white p-7 flex-col justify-between">
          <div>
            <h3 className="text-sm font-semibold text-teal-300 uppercase tracking-wider">
              What ShortlistIQ Generates
            </h3>
            <p className="text-slate-300 text-xs mt-1.5 leading-relaxed">
              One structured Gemini pass creates everything needed to publish and
              screen fairly right away.
            </p>

            <div className="mt-6 space-y-4">
              {[
                {
                  icon: FileText,
                  title: "Publish-Ready Job Posting",
                  desc: "Clean headline, markdown body, and clear role expectations.",
                },
                {
                  icon: ShieldCheck,
                  title: "Inclusive Language Audit",
                  desc: "Flags biased or burnout-heavy phrasing with practical rewrites.",
                },
                {
                  icon: Globe2,
                  title: "Recommended Platforms",
                  desc: "5–6 tailored job boards and niche communities with posting tips.",
                },
                {
                  icon: Target,
                  title: "Weighted Screening Rubric",
                  desc: "Must-haves, nice-to-haves, red flags, and 4-axis weights summing to 100%.",
                },
              ].map((item) => (
                <div key={item.title} className="flex items-start gap-3">
                  <div className="w-8 h-8 rounded-lg bg-slate-800 border border-slate-700 flex items-center justify-center text-teal-300 shrink-0 mt-0.5">
                    <item.icon className="w-4 h-4" />
                  </div>
                  <div>
                    <p className="text-sm font-semibold text-white">
                      {item.title}
                    </p>
                    <p className="text-xs text-slate-400 mt-0.5 leading-relaxed">
                      {item.desc}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="mt-6 pt-4 border-t border-slate-800 flex items-center gap-2 text-xs text-slate-400">
            <CheckCircle2 className="w-4 h-4 text-teal-400 shrink-0" />
            Saved directly to Neon PostgreSQL for instant re-ranking.
          </div>
        </div>
      </div>
    </div>
  );
}