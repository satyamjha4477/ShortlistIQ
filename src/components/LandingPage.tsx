import {
  ArrowRight,
  CheckCircle2,
  FileSearch,
  Loader2,
  LogIn,
  Mail,
  Play,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Target,
  Upload,
  Zap,
} from "lucide-react";
import type { AuthUser } from "../types";

interface LandingPageProps {
  user: AuthUser | null;
  onLaunchWorkspace: () => void;
  onTryDemo: () => void;
  onOpenAuth: (mode?: "login" | "register") => void;
  demoLoading: boolean;
}

export function LandingPage({
  user,
  onLaunchWorkspace,
  onTryDemo,
  onOpenAuth,
  demoLoading,
}: LandingPageProps) {
  return (
    <div className="min-h-screen bg-[#F4F6F9] text-slate-900 flex flex-col">
      {/* Top Navbar */}
      <header className="sticky top-0 z-30 border-b border-slate-200/80 bg-white/90 backdrop-blur">
        <div className="max-w-6xl mx-auto px-5 h-16 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-[#0F172A] flex items-center justify-center shadow-sm">
              <Sparkles className="w-4.5 h-4.5 text-[#2DD4BF]" />
            </div>
            <div>
              <span className="font-bold text-slate-900 tracking-tight text-lg">
                Shortlist<span className="text-[#0D9488]">IQ</span>
              </span>
            </div>
          </div>

          <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-slate-600">
            <a href="#workflow" className="hover:text-slate-900 transition-colors">
              Workflow
            </a>
            <a href="#features" className="hover:text-slate-900 transition-colors">
              Capabilities
            </a>
            <a href="#trust" className="hover:text-slate-900 transition-colors">
              Fairness &amp; Safety
            </a>
          </nav>

          <div className="flex items-center gap-2.5">
            <button
              onClick={onTryDemo}
              disabled={demoLoading}
              className="hidden sm:inline-flex items-center gap-1.5 px-3.5 py-2 text-sm font-semibold text-[#0F766E] bg-teal-50 border border-teal-200 rounded-lg hover:bg-teal-100 transition-colors disabled:opacity-60 cursor-pointer"
            >
              {demoLoading ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Play className="w-3.5 h-3.5" />
              )}
              Live Demo
            </button>

            {user ? (
              <button
                onClick={onLaunchWorkspace}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-semibold text-white bg-[#0D9488] rounded-lg hover:bg-[#0F766E] transition-colors shadow-sm cursor-pointer"
              >
                {user.name.split(" ")[0]}&apos;s Workspace
                <ArrowRight className="w-4 h-4" />
              </button>
            ) : (
              <button
                onClick={() => onOpenAuth("login")}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-semibold text-white bg-[#0F172A] rounded-lg hover:bg-slate-800 transition-colors shadow-sm cursor-pointer"
              >
                <LogIn className="w-4 h-4 text-teal-300" />
                Sign In
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <section className="relative overflow-hidden">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 h-[480px] bg-[radial-gradient(ellipse_at_top_right,rgba(13,148,136,0.12),transparent_60%)]"
        />
        <div className="max-w-6xl mx-auto px-5 py-16 md:py-24 grid lg:grid-cols-12 gap-12 items-center relative">
          <div className="lg:col-span-6 space-y-6">
            <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-white border border-slate-200 shadow-xs text-xs font-semibold text-slate-700">
              <span className="w-2 h-2 rounded-full bg-[#0D9488]" />
              Evidence-First AI Recruiter Agent
            </div>

            <h1 className="text-4xl sm:text-5xl font-extrabold tracking-tight text-slate-950 leading-[1.1]">
              Screen faster.{" "}
              <span className="text-[#0D9488]">Explain every score.</span>
            </h1>

            <p className="text-lg text-slate-600 leading-relaxed max-w-xl">
              Turn a rough job description into a bias-checked posting, verified
              platform recommendations, weighted rubric, ranked shortlist with
              verbatim resume quotes, interview questions, and outreach
              emails—in one workspace.
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <button
                onClick={onTryDemo}
                disabled={demoLoading}
                className="inline-flex items-center gap-2 px-6 py-3.5 text-sm font-semibold text-white bg-[#0D9488] rounded-xl hover:bg-[#0F766E] transition-all shadow-sm hover:shadow cursor-pointer disabled:opacity-70"
              >
                {demoLoading ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    Loading Demo Role...
                  </>
                ) : (
                  <>
                    <Play className="w-4 h-4 fill-current" />
                    Try 1-Click Live Demo
                  </>
                )}
              </button>

              {user ? (
                <button
                  onClick={onLaunchWorkspace}
                  className="inline-flex items-center gap-2 px-6 py-3.5 text-sm font-semibold text-slate-800 bg-white border border-slate-300 rounded-xl hover:bg-slate-50 transition-colors cursor-pointer"
                >
                  Open My Workspace
                  <ArrowRight className="w-4 h-4" />
                </button>
              ) : (
                <button
                  onClick={() => onOpenAuth("login")}
                  className="inline-flex items-center gap-2 px-6 py-3.5 text-sm font-semibold text-slate-800 bg-white border border-slate-300 rounded-xl hover:bg-slate-50 transition-colors cursor-pointer"
                >
                  <LogIn className="w-4 h-4 text-[#0D9488]" />
                  Sign In / Create Account
                </button>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-x-6 gap-y-2 pt-3 text-xs font-medium text-slate-500">
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4 text-[#0D9488]" />
                1-click guest demo · Optional private JWT accounts
              </span>
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4 text-[#0D9488]" />
                PDF, DOCX &amp; TXT parsing
              </span>
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4 text-[#0D9488]" />
                Blind screening mode
              </span>
            </div>
          </div>

          {/* Interactive-style Preview Card */}
          <div className="lg:col-span-6">
            <div className="rounded-2xl border border-slate-200 bg-white shadow-xl shadow-slate-900/5 overflow-hidden">
              <div className="bg-[#0F172A] px-5 py-3.5 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <div className="flex gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-full bg-rose-400/80" />
                    <span className="w-2.5 h-2.5 rounded-full bg-amber-400/80" />
                    <span className="w-2.5 h-2.5 rounded-full bg-teal-400/80" />
                  </div>
                  <span className="ml-2 text-xs font-medium text-slate-300 truncate">
                    AI-First Software Engineer · Ranked Shortlist
                  </span>
                </div>
                <span className="text-[11px] font-mono font-semibold text-teal-300 bg-teal-950/80 border border-teal-800/70 px-2 py-0.5 rounded">
                  LIVE RUBRIC
                </span>
              </div>

              <div className="p-5 space-y-3.5 bg-[#F8FAFC]">
                {/* Sample Card 1 */}
                <div className="rounded-xl bg-white border border-slate-200 p-4 shadow-2xs">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-xs font-semibold text-slate-400">
                          #1
                        </span>
                        <h3 className="font-semibold text-slate-900 text-sm">
                          Ananya Mehta
                        </h3>
                        <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-[#CCFBF1] text-[#0F766E]">
                          Strong Match
                        </span>
                      </div>
                      <p className="text-xs text-slate-500 mt-1">
                        PulseScale Growth Studio · TypeScript, Gemini, Prisma
                      </p>
                    </div>
                    <div className="px-2.5 py-1.5 rounded-lg bg-[#0D9488] text-white font-mono text-sm font-bold shrink-0">
                      93
                    </div>
                  </div>
                  <div className="mt-3 pl-3 border-l-2 border-teal-400 text-xs text-slate-600 italic leading-relaxed">
                    &ldquo;...cutting malformed JSON errors from 11% to 0.4% with
                    Zod validation and automatic model fallback.&rdquo;
                  </div>
                </div>

                {/* Sample Card 2 */}
                <div className="rounded-xl bg-white border border-slate-200 p-4 shadow-2xs">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-xs font-semibold text-slate-400">
                          #2
                        </span>
                        <h3 className="font-semibold text-slate-900 text-sm">
                          Rohan Kapoor
                        </h3>
                        <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-[#CCFBF1] text-[#0F766E]">
                          Phone Screen
                        </span>
                      </div>
                      <p className="text-xs text-slate-500 mt-1">
                        BrightNest SaaS · Claude API, React, Vercel + Neon
                      </p>
                    </div>
                    <div className="px-2.5 py-1.5 rounded-lg bg-[#0D9488] text-white font-mono text-sm font-bold shrink-0">
                      82
                    </div>
                  </div>
                </div>

                {/* Sample Card 3 - Prompt Injection Flagged */}
                <div className="rounded-xl bg-white border border-rose-200 p-4 shadow-2xs">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-mono text-xs font-semibold text-slate-400">
                          #4
                        </span>
                        <h3 className="font-semibold text-slate-900 text-sm">
                          Vikram Sharma
                        </h3>
                        <span className="inline-flex items-center gap-1 text-[11px] font-semibold px-2 py-0.5 rounded-full bg-[#FFE4E6] text-[#BE123C]">
                          <ShieldAlert className="w-3 h-3" />
                          Injection Flagged
                        </span>
                      </div>
                      <p className="text-xs text-rose-700 mt-1">
                        Hidden instruction attempted to force 99/100 score.
                        Blocked.
                      </p>
                    </div>
                    <div className="px-2.5 py-1.5 rounded-lg bg-rose-600 text-white font-mono text-sm font-bold shrink-0">
                      31
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Capability Strip */}
      <section className="border-y border-slate-200 bg-white">
        <div className="max-w-6xl mx-auto px-5 py-7 grid grid-cols-2 md:grid-cols-4 gap-6">
          {[
            { label: "Resume Formats", value: "PDF / DOCX / TXT" },
            { label: "Scoring Engine", value: "4-Axis Weighted" },
            { label: "Bias Mitigation", value: "Blind Redaction" },
            { label: "Session Security", value: "HttpOnly JWT + Neon" },
          ].map((item) => (
            <div key={item.label} className="text-center md:text-left">
              <div className="text-sm font-bold text-slate-900 font-mono">
                {item.value}
              </div>
              <div className="text-xs text-slate-500 mt-0.5">{item.label}</div>
            </div>
          ))}
        </div>
      </section>

      {/* 3-Step Workflow */}
      <section id="workflow" className="max-w-6xl mx-auto px-5 py-16 md:py-20">
        <div className="max-w-2xl">
          <p className="text-xs font-bold uppercase tracking-wider text-[#0D9488]">
            End-to-End Flow
          </p>
          <h2 className="text-3xl font-bold tracking-tight text-slate-950 mt-2">
            From raw job brief to ready-to-send interview invites
          </h2>
        </div>

        <div className="mt-10 grid md:grid-cols-3 gap-6">
          {[
            {
              step: "01",
              icon: Sparkles,
              title: "Generate Posting & Rubric",
              body: "Paste a rough JD. ShortlistIQ rewrites it cleanly, flags non-inclusive phrasing, recommends verified job portals with posting links, and creates a weighted scoring rubric.",
            },
            {
              step: "02",
              icon: Upload,
              title: "Batch Screen with Proof",
              body: "Upload PDF, DOCX, or TXT resumes (or paste text). Each candidate is scored 0–100 with transparent math, verbatim quotes, gap severity, and duplicate detection.",
            },
            {
              step: "03",
              icon: Mail,
              title: "Compare, Interview & Outreach",
              body: "Compare top picks side by side, tune rubric weights live to re-rank immediately, review tailored interview questions, and draft personalized emails.",
            },
          ].map((card) => (
            <div
              key={card.step}
              className="rounded-2xl border border-slate-200 bg-white p-6 shadow-2xs hover:shadow-md transition-shadow"
            >
              <div className="flex items-center justify-between">
                <div className="w-10 h-10 rounded-xl bg-teal-50 border border-teal-200 flex items-center justify-center text-[#0D9488]">
                  <card.icon className="w-5 h-5" />
                </div>
                <span className="font-mono text-xs font-bold text-slate-300">
                  {card.step}
                </span>
              </div>
              <h3 className="text-lg font-bold text-slate-900 mt-5">
                {card.title}
              </h3>
              <p className="text-sm text-slate-600 mt-2 leading-relaxed">
                {card.body}
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* Core Differentiators */}
      <section id="features" className="max-w-6xl mx-auto px-5 pb-16 md:pb-20">
        <div id="trust" className="grid md:grid-cols-2 lg:grid-cols-4 gap-5">
          {[
            {
              icon: FileSearch,
              title: "Verbatim Evidence",
              desc: "Every strength quotes directly from the uploaded resume so recruiters verify claims in seconds.",
            },
            {
              icon: Target,
              title: "Live Weight Re-Ranking",
              desc: "Drag Skills, Experience, Projects, and Communication weights to re-score everyone instantly.",
            },
            {
              icon: ShieldCheck,
              title: "Blind Screening Mode",
              desc: "Toggle redaction to mask names, emails, phones, profile links, and pronouns before AI scoring.",
            },
            {
              icon: Zap,
              title: "Anti-Stuffing Guard",
              desc: "Flags hidden prompt injections and keyword walls lacking real project or work evidence.",
            },
          ].map((feat) => (
            <div
              key={feat.title}
              className="rounded-xl border border-slate-200 bg-white p-5"
            >
              <feat.icon className="w-5 h-5 text-[#0D9488]" />
              <h3 className="font-semibold text-slate-900 mt-3 text-sm">
                {feat.title}
              </h3>
              <p className="text-xs text-slate-600 mt-1.5 leading-relaxed">
                {feat.desc}
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* Dark Slate CTA Banner */}
      <section className="max-w-6xl mx-auto px-5 pb-16 w-full">
        <div className="rounded-2xl bg-[#0F172A] px-8 py-12 md:px-12 flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
          <div className="max-w-xl">
            <h2 className="text-2xl md:text-3xl font-bold text-white tracking-tight">
              See explainable screening in action right now.
            </h2>
            <p className="text-slate-300 text-sm md:text-base mt-2">
              Load the pre-built AI-First Software Engineer role with 4 realistic
              candidates—including a prompt-injection stress test.
            </p>
          </div>
          <div className="flex flex-wrap gap-3 shrink-0">
            <button
              onClick={onTryDemo}
              disabled={demoLoading}
              className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-[#0D9488] hover:bg-[#14B8A6] text-white font-semibold text-sm transition-colors cursor-pointer disabled:opacity-70"
            >
              {demoLoading ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Play className="w-4 h-4 fill-current" />
              )}
              Try Live Demo
            </button>
            <button
              onClick={() => (user ? onLaunchWorkspace() : onOpenAuth("register"))}
              className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-slate-800 hover:bg-slate-700 text-white border border-slate-700 font-semibold text-sm transition-colors cursor-pointer"
            >
              {user ? "Open Workspace" : "Create Free Account"}
            </button>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="mt-auto border-t border-slate-200 bg-white">
        <div className="max-w-6xl mx-auto px-5 py-6 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-slate-500">
          <div className="flex items-center gap-2 font-semibold text-slate-700">
            <Sparkles className="w-3.5 h-3.5 text-[#0D9488]" />
            ShortlistIQ
          </div>
          <div>
            Built for the SuperKreatives Buildathon · React, Express, Prisma, Neon
            &amp; Gemini API
          </div>
        </div>
      </footer>
    </div>
  );
}