import { useCallback, useEffect, useState } from "react";
import {
  CheckCircle2,
  Download,
  Home,
  LayoutDashboard,
  Loader2,
  LogIn,
  LogOut,
  Menu,
  Play,
  Plus,
  RotateCcw,
  Sparkles,
  Target,
  Trash2,
  Upload,
  Users,
  X,
} from "lucide-react";
import { AuthModal } from "./components/AuthModal";
import { CandidateDrawer } from "./components/CandidateDrawer";
import { CandidatesView } from "./components/CandidatesView";
import { JobRubricView } from "./components/JobRubricView";
import { LandingPage } from "./components/LandingPage";
import { NewJobModal } from "./components/NewJobModal";
import { OverviewView } from "./components/OverviewView";
import { ScreenView } from "./components/ScreenView";
import { api, getInitials } from "./lib/api";
import type { AuthUser, Candidate, Job, JobSummary } from "./types";

type AppView = "overview" | "screen" | "candidates" | "rubric";

function getInitialPath(): string {
  if (typeof window === "undefined") return "/";
  return window.location.pathname.startsWith("/app") ? "/app" : "/";
}

function summarizeJob(job: Job): JobSummary {
  const count = job.candidates.length;
  return {
    id: job.id,
    title: job.title,
    companyContext: job.companyContext,
    postingHeadline: job.postingHeadline,
    isDemo: job.isDemo,
    createdAt: job.createdAt,
    updatedAt: job.updatedAt,
    candidateCount: count,
    shortlistedCount: job.candidates.filter((c) => c.status === "SHORTLISTED")
      .length,
    topScore: count
      ? Math.max(...job.candidates.map((c) => c.overallScore))
      : null,
  };
}

export function App() {
  const [path, setPath] = useState<string>(getInitialPath);
  const [activeView, setActiveView] = useState<AppView>("overview");
  const [jobs, setJobs] = useState<JobSummary[]>([]);
  const [activeJob, setActiveJob] = useState<Job | null>(null);
  const [selectedCandidate, setSelectedCandidate] = useState<Candidate | null>(
    null,
  );

  // Auth state
  const [currentUser, setCurrentUser] = useState<AuthUser | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [authModalMode, setAuthModalMode] = useState<"login" | "register">(
    "login",
  );
  const [loggingOut, setLoggingOut] = useState(false);

  const [loadingJobs, setLoadingJobs] = useState(false);
  const [loadingJobId, setLoadingJobId] = useState<string | null>(null);
  const [demoLoading, setDemoLoading] = useState(false);
  const [newJobOpen, setNewJobOpen] = useState(false);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [confirmDeleteJobId, setConfirmDeleteJobId] = useState<string | null>(
    null,
  );
  const [deletingJobId, setDeletingJobId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    if (!notice) return;
    const timer = window.setTimeout(() => setNotice(null), 4000);
    return () => window.clearTimeout(timer);
  }, [notice]);

  // Hydrate current JWT session cookie on app load
  useEffect(() => {
    let cancelled = false;
    api
      .getMe()
      .then(({ user }) => {
        if (!cancelled) setCurrentUser(user);
      })
      .catch(() => {
        if (!cancelled) setCurrentUser(null);
      })
      .finally(() => {
        if (!cancelled) setAuthReady(true);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const navigatePath = useCallback((nextPath: string) => {
    const normalized = nextPath.startsWith("/app") ? "/app" : "/";
    if (window.location.pathname !== normalized) {
      window.history.pushState({}, "", normalized);
    }
    setPath(normalized);
  }, []);

  useEffect(() => {
    function onPopState() {
      setPath(getInitialPath());
    }
    window.addEventListener("popstate", onPopState);
    return () => window.removeEventListener("popstate", onPopState);
  }, []);

  const refreshJobList = useCallback(async () => {
    const { jobs: fetched } = await api.listJobs();
    setJobs(fetched);
    return fetched;
  }, []);

  const openJob = useCallback(async (jobId: string, nextView?: AppView) => {
    setLoadingJobId(jobId);
    setError(null);
    setSelectedCandidate(null);
    setConfirmDeleteJobId(null);
    try {
      const { job } = await api.getJob(jobId);
      setActiveJob(job);
      setJobs((prev) =>
        prev.some((j) => j.id === job.id)
          ? prev.map((j) => (j.id === job.id ? summarizeJob(job) : j))
          : [summarizeJob(job), ...prev],
      );
      if (nextView) setActiveView(nextView);
      setMobileNavOpen(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load role.");
    } finally {
      setLoadingJobId(null);
    }
  }, []);

  // Load jobs list whenever entering /app or switching user context
  useEffect(() => {
    if (path !== "/app" || !authReady) return;
    let cancelled = false;

    async function bootstrap() {
      setLoadingJobs(true);
      setError(null);
      try {
        const fetched = await refreshJobList();
        if (cancelled) return;
        if (fetched.length > 0) {
          const { job } = await api.getJob(fetched[0].id);
          if (!cancelled) setActiveJob(job);
        } else {
          setActiveJob(null);
        }
      } catch (err) {
        if (!cancelled) {
          setError(
            err instanceof Error
              ? err.message
              : "Could not load workspace roles.",
          );
        }
      } finally {
        if (!cancelled) setLoadingJobs(false);
      }
    }

    bootstrap();
    return () => {
      cancelled = true;
    };
  }, [path, authReady, currentUser?.id, refreshJobList]);

  function openAuthModal(mode: "login" | "register" = "login") {
    setAuthModalMode(mode);
    setAuthModalOpen(true);
    setMobileNavOpen(false);
  }

  function handleAuthSuccess(user: AuthUser) {
    setAuthModalOpen(false);
    setActiveJob(null);
    setSelectedCandidate(null);
    setJobs([]);
    setCurrentUser(user);
    setActiveView("overview");
    navigatePath("/app");
    setNotice(`Signed in as ${user.name}. Your private workspace is ready.`);
  }

  async function handleLogout() {
    setLoggingOut(true);
    setError(null);
    try {
      await api.logout();
      setActiveJob(null);
      setSelectedCandidate(null);
      setJobs([]);
      setCurrentUser(null);
      setNotice("Signed out. Switched back to Guest Demo Mode.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to sign out.");
    } finally {
      setLoggingOut(false);
    }
  }

  async function handleTryDemo(reset = false) {
    setDemoLoading(true);
    setError(null);
    setNotice(null);
    try {
      const { job } = await api.loadDemo(reset);
      setActiveJob(job);
      setSelectedCandidate(null);
      setConfirmDeleteJobId(null);
      setActiveView("candidates");
      navigatePath("/app");
      await refreshJobList();
      setMobileNavOpen(false);
      window.scrollTo({ top: 0, behavior: "smooth" });
      if (reset) {
        setNotice(
          `Sample demo reset to ${job.candidates.length} default candidates. Custom roles stay untouched.`,
        );
      }
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to load live demo.",
      );
      navigatePath("/app");
    } finally {
      setDemoLoading(false);
    }
  }

  function handleJobCreated(job: Job) {
    setNewJobOpen(false);
    setActiveJob(job);
    setSelectedCandidate(null);
    setJobs((prev) => [summarizeJob(job), ...prev.filter((j) => j.id !== job.id)]);
    setActiveView("screen");
    navigatePath("/app");
    setMobileNavOpen(false);
  }

  function handleJobUpdated(updated: Job) {
    setActiveJob(updated);
    setJobs((prev) =>
      prev.map((j) => (j.id === updated.id ? summarizeJob(updated) : j)),
    );
    if (selectedCandidate) {
      const refreshed = updated.candidates.find(
        (c) => c.id === selectedCandidate.id,
      );
      if (refreshed) setSelectedCandidate(refreshed);
    }
  }

  function handleCandidatesUpdated(candidates: Candidate[]) {
    setActiveJob((prev) => {
      if (!prev) return prev;
      const updated = { ...prev, candidates };
      setJobs((list) =>
        list.map((j) => (j.id === updated.id ? summarizeJob(updated) : j)),
      );
      return updated;
    });
  }

  function handleCandidateUpdated(updatedCandidate: Candidate) {
    setActiveJob((prev) => {
      if (!prev) return prev;
      const nextCandidates = prev.candidates
        .map((c) => (c.id === updatedCandidate.id ? updatedCandidate : c))
        .sort((a, b) => b.overallScore - a.overallScore);
      const nextJob = { ...prev, candidates: nextCandidates };
      setJobs((list) =>
        list.map((j) => (j.id === nextJob.id ? summarizeJob(nextJob) : j)),
      );
      return nextJob;
    });
    setSelectedCandidate((curr) =>
      curr?.id === updatedCandidate.id ? updatedCandidate : curr,
    );
  }

  function handleCandidateDeleted(candidateId: string) {
    setActiveJob((prev) => {
      if (!prev) return prev;
      const nextCandidates = prev.candidates.filter((c) => c.id !== candidateId);
      const nextJob = { ...prev, candidates: nextCandidates };
      setJobs((list) =>
        list.map((j) => (j.id === nextJob.id ? summarizeJob(nextJob) : j)),
      );
      return nextJob;
    });
    setSelectedCandidate((curr) => (curr?.id === candidateId ? null : curr));
  }

  async function handleDeleteJob(jobId: string) {
    setDeletingJobId(jobId);
    setError(null);
    try {
      await api.deleteJob(jobId);
      const remaining = jobs.filter((j) => j.id !== jobId);
      setJobs(remaining);
      setConfirmDeleteJobId(null);

      if (activeJob?.id === jobId) {
        setSelectedCandidate(null);
        if (remaining.length > 0) {
          const { job } = await api.getJob(remaining[0].id);
          setActiveJob(job);
        } else {
          setActiveJob(null);
        }
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to delete role.");
    } finally {
      setDeletingJobId(null);
    }
  }

  if (path === "/") {
    return (
      <>
        <LandingPage
          user={currentUser}
          onLaunchWorkspace={() => navigatePath("/app")}
          onTryDemo={() => handleTryDemo(false)}
          onOpenAuth={openAuthModal}
          demoLoading={demoLoading}
        />
        <AuthModal
          open={authModalOpen}
          initialMode={authModalMode}
          onClose={() => setAuthModalOpen(false)}
          onSuccess={handleAuthSuccess}
          onTryDemo={() => handleTryDemo(false)}
        />
      </>
    );
  }

  const navItems: Array<{
    id: AppView;
    label: string;
    icon: typeof LayoutDashboard;
    badge?: number;
  }> = [
    { id: "overview", label: "Overview", icon: LayoutDashboard },
    { id: "screen", label: "Screen Resumes", icon: Upload },
    {
      id: "candidates",
      label: "Candidates",
      icon: Users,
      badge: activeJob?.candidates.length,
    },
    { id: "rubric", label: "Job & Rubric", icon: Target },
  ];

  const viewTitles: Record<AppView, { label: string; desc: string }> = {
    overview: {
      label: "Role Overview",
      desc: "Pipeline health, top matches, and quick actions.",
    },
    screen: {
      label: "AI Resume Screening",
      desc: "Batch upload resumes or paste text for evidence-backed scoring.",
    },
    candidates: {
      label: "Ranked Candidates",
      desc: "Compare scores, inspect verbatim quotes, and manage stages.",
    },
    rubric: {
      label: "Job Posting & Rubric",
      desc: "Tune weights live to re-rank immediately, edit posting, or review boards.",
    },
  };

  const hasDemoJob = jobs.some((j) => j.isDemo);

  const sidebarContent = (
    <div className="flex flex-col h-full bg-[#0F172A] text-white w-64 select-none">
      {/* Brand */}
      <div className="px-5 h-16 flex items-center justify-between border-b border-slate-800 shrink-0">
        <button
          type="button"
          onClick={() => navigatePath("/")}
          className="flex items-center gap-2.5 text-left cursor-pointer group"
        >
          <div className="w-8 h-8 rounded-lg bg-slate-800 border border-slate-700 flex items-center justify-center group-hover:border-teal-500/60 transition-colors">
            <Sparkles className="w-4 h-4 text-[#2DD4BF]" />
          </div>
          <span className="font-bold tracking-tight text-base text-white">
            Shortlist<span className="text-[#2DD4BF]">IQ</span>
          </span>
        </button>

        <button
          type="button"
          onClick={() => setMobileNavOpen(false)}
          className="lg:hidden p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 cursor-pointer"
          aria-label="Close sidebar"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Primary Action */}
      <div className="p-4 shrink-0">
        <button
          type="button"
          onClick={() => {
            setNewJobOpen(true);
            setMobileNavOpen(false);
          }}
          className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#0D9488] hover:bg-[#14B8A6] text-white text-sm font-semibold transition-colors shadow-sm cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          New Job Role
        </button>
      </div>

      {/* Section Nav */}
      {activeJob && (
        <nav className="px-3 space-y-1 shrink-0" aria-label="Workspace views">
          <div className="px-2.5 pb-1 text-[10px] font-bold uppercase tracking-wider text-slate-500">
            Workspace
          </div>
          {navItems.map((item) => {
            const active = activeView === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setActiveView(item.id);
                  setMobileNavOpen(false);
                }}
                className={`w-full flex items-center justify-between px-3 py-2 rounded-xl text-xs font-semibold transition-colors cursor-pointer ${
                  active
                    ? "bg-teal-500/15 text-[#2DD4BF] border border-teal-500/30"
                    : "text-slate-300 hover:bg-slate-800/80 hover:text-white border border-transparent"
                }`}
              >
                <span className="inline-flex items-center gap-2.5">
                  <item.icon className="w-4 h-4 shrink-0" />
                  {item.label}
                </span>
                {typeof item.badge === "number" && (
                  <span
                    className={`font-mono text-[10px] px-1.5 py-0.5 rounded-md ${
                      active
                        ? "bg-teal-500/25 text-teal-200"
                        : "bg-slate-800 text-slate-400"
                    }`}
                  >
                    {item.badge}
                  </span>
                )}
              </button>
            );
          })}
        </nav>
      )}

      {/* Jobs Switcher */}
      <div className="mt-5 px-3 flex-1 overflow-y-auto min-h-0">
        <div className="px-2.5 pb-2 flex items-center justify-between text-[10px] font-bold uppercase tracking-wider text-slate-500">
          <span>
            {currentUser ? "Private Roles" : "Roles"} ({jobs.length})
          </span>
        </div>

        {jobs.length === 0 ? (
          <div className="px-2.5 py-3 text-xs text-slate-500 leading-relaxed">
            No roles created yet. Start with a new JD or load the live demo.
          </div>
        ) : (
          <div className="space-y-1.5">
            {jobs.map((job) => {
              const selected = activeJob?.id === job.id;
              const confirming = confirmDeleteJobId === job.id;

              return (
                <div
                  key={job.id}
                  className={`rounded-xl border transition-colors ${
                    selected
                      ? "bg-slate-800/90 border-slate-700"
                      : "border-transparent hover:bg-slate-800/50"
                  }`}
                >
                  <div className="flex items-start gap-1 p-2.5">
                    <button
                      type="button"
                      onClick={() => openJob(job.id)}
                      className="flex-1 text-left min-w-0 cursor-pointer"
                    >
                      <div className="flex items-center gap-1.5">
                        <span
                          className={`text-xs font-semibold truncate ${
                            selected ? "text-white" : "text-slate-300"
                          }`}
                        >
                          {job.title}
                        </span>
                        {job.isDemo && (
                          <span className="text-[9px] font-mono font-bold px-1.5 py-0.5 rounded bg-teal-950 text-teal-300 border border-teal-800 shrink-0">
                            DEMO
                          </span>
                        )}
                      </div>
                      <div className="flex items-center gap-2 mt-1 text-[11px] text-slate-400">
                        <span>{job.candidateCount} CVs</span>
                        {job.topScore !== null && (
                          <span className="font-mono text-teal-300">
                            Top {job.topScore}
                          </span>
                        )}
                      </div>
                    </button>

                    <button
                      type="button"
                      onClick={() =>
                        setConfirmDeleteJobId(confirming ? null : job.id)
                      }
                      className="p-1 rounded-md text-slate-500 hover:text-rose-400 hover:bg-slate-700/60 transition-colors cursor-pointer shrink-0"
                      aria-label={`Delete ${job.title}`}
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  {confirming && (
                    <div className="px-2.5 pb-2.5 flex items-center justify-between gap-2 text-[11px]">
                      <span className="text-rose-300 font-medium">
                        Delete role?
                      </span>
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => handleDeleteJob(job.id)}
                          disabled={deletingJobId === job.id}
                          className="px-2 py-0.5 rounded bg-rose-600 hover:bg-rose-500 text-white font-semibold cursor-pointer disabled:opacity-60"
                        >
                          {deletingJobId === job.id ? "..." : "Yes"}
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteJobId(null)}
                          className="px-2 py-0.5 rounded bg-slate-700 text-slate-200 hover:bg-slate-600 cursor-pointer"
                        >
                          No
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Bottom Footer: Account + Demo Controls */}
      <div className="p-3 border-t border-slate-800 space-y-2 shrink-0">
        {currentUser ? (
          <div className="rounded-xl bg-slate-800/80 border border-slate-700 p-2.5 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <div className="w-7 h-7 rounded-lg bg-teal-500/20 border border-teal-500/40 text-teal-300 font-bold text-[11px] flex items-center justify-center shrink-0">
                {getInitials(currentUser.name)}
              </div>
              <div className="min-w-0">
                <div className="text-xs font-semibold text-white truncate">
                  {currentUser.name}
                </div>
                <div className="text-[10px] text-slate-400 truncate">
                  {currentUser.email}
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={handleLogout}
              disabled={loggingOut}
              title="Sign out"
              className="p-1.5 rounded-lg text-slate-400 hover:text-rose-300 hover:bg-slate-700/80 transition-colors cursor-pointer shrink-0 disabled:opacity-50"
            >
              {loggingOut ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <LogOut className="w-3.5 h-3.5" />
              )}
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => openAuthModal("login")}
            className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-xl bg-teal-500/15 hover:bg-teal-500/25 text-xs font-semibold text-teal-300 border border-teal-500/30 transition-colors cursor-pointer"
          >
            <LogIn className="w-3.5 h-3.5" />
            Sign In · Private Workspace
          </button>
        )}

        <button
          type="button"
          onClick={() => handleTryDemo(hasDemoJob)}
          disabled={demoLoading}
          className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-slate-200 border border-slate-700 transition-colors cursor-pointer disabled:opacity-60"
        >
          {demoLoading ? (
            <Loader2 className="w-3.5 h-3.5 animate-spin" />
          ) : hasDemoJob ? (
            <RotateCcw className="w-3.5 h-3.5" />
          ) : (
            <Play className="w-3.5 h-3.5 fill-current text-teal-300" />
          )}
          {demoLoading
            ? hasDemoJob
              ? "Resetting Demo..."
              : "Loading Demo..."
            : hasDemoJob
              ? "Reset Sample Demo"
              : "Load Sample Demo"}
        </button>

        <button
          type="button"
          onClick={() => navigatePath("/")}
          className="w-full flex items-center justify-center gap-2 px-3 py-1.5 rounded-xl text-xs font-medium text-slate-400 hover:text-white hover:bg-slate-800/70 transition-colors cursor-pointer"
        >
          <Home className="w-3.5 h-3.5" />
          Back to Landing
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex bg-[#F4F6F9] text-slate-900">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:block sticky top-0 h-screen shrink-0">
        {sidebarContent}
      </aside>

      {/* Mobile Sidebar Drawer */}
      {mobileNavOpen && (
        <div
          className="fixed inset-0 z-50 lg:hidden flex bg-slate-950/60 backdrop-blur-[1px]"
          onClick={() => setMobileNavOpen(false)}
        >
          <div
            className="h-full shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            {sidebarContent}
          </div>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top Bar */}
        <header className="sticky top-0 z-20 h-16 bg-white/95 backdrop-blur border-b border-slate-200 px-4 sm:px-6 flex items-center justify-between gap-4 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileNavOpen(true)}
              className="lg:hidden p-2 -ml-2 rounded-lg text-slate-600 hover:bg-slate-100 cursor-pointer"
              aria-label="Open menu"
            >
              <Menu className="w-5 h-5" />
            </button>

            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h1 className="text-base sm:text-lg font-bold text-slate-950 truncate">
                  {activeJob ? activeJob.title : "ShortlistIQ Workspace"}
                </h1>
                {activeJob?.isDemo && (
                  <span className="hidden sm:inline-flex text-[10px] font-mono font-bold px-2 py-0.5 rounded-full bg-[#CCFBF1] text-[#0F766E] border border-teal-200 shrink-0">
                    DEMO DATA
                  </span>
                )}
                {!currentUser && (
                  <span className="hidden md:inline-flex text-[10px] font-semibold px-2 py-0.5 rounded-full bg-slate-100 text-slate-600 border border-slate-200 shrink-0">
                    Guest Mode
                  </span>
                )}
              </div>
              <p className="text-xs text-slate-500 truncate hidden sm:block">
                {activeJob
                  ? `${viewTitles[activeView].label} · ${viewTitles[activeView].desc}`
                  : "Create a role from a job description or load the pre-built demo."}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {!currentUser && (
              <button
                type="button"
                onClick={() => openAuthModal("login")}
                className="hidden sm:inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-xl transition-colors cursor-pointer"
              >
                <LogIn className="w-3.5 h-3.5 text-[#0D9488]" />
                Sign In
              </button>
            )}
            {activeJob && activeJob.candidates.length > 0 && (
              <a
                href={api.exportCsvUrl(activeJob.id)}
                className="hidden sm:inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-xl transition-colors"
              >
                <Download className="w-3.5 h-3.5" />
                Export CSV
              </a>
            )}
            {activeJob && activeView !== "screen" && (
              <button
                type="button"
                onClick={() => setActiveView("screen")}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-[#0D9488] hover:bg-[#0F766E] rounded-xl transition-colors shadow-2xs cursor-pointer"
              >
                <Upload className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Screen Resumes</span>
                <span className="sm:hidden">Screen</span>
              </button>
            )}
          </div>
        </header>

        {/* Global Error Banner */}
        {error && (
          <div className="mx-4 sm:mx-6 mt-4 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-medium text-rose-700 flex items-center justify-between gap-3">
            <span>{error}</span>
            <button
              type="button"
              onClick={() => setError(null)}
              className="text-rose-500 hover:text-rose-800 cursor-pointer shrink-0"
              aria-label="Dismiss error"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {/* Global Success Banner */}
        {notice && (
          <div className="mx-4 sm:mx-6 mt-4 rounded-xl border border-teal-200 bg-teal-50 px-4 py-3 text-xs font-semibold text-[#0F766E] flex items-center justify-between gap-3">
            <span className="inline-flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-[#0D9488] shrink-0" />
              {notice}
            </span>
            <button
              type="button"
              onClick={() => setNotice(null)}
              className="text-teal-600 hover:text-teal-900 cursor-pointer shrink-0"
              aria-label="Dismiss notice"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {/* Workspace Body */}
        <main className="flex-1 p-4 sm:p-6 lg:p-8">
          {!authReady || (loadingJobs && !activeJob) || loadingJobId ? (
            <div className="flex flex-col items-center justify-center py-24 text-slate-500 gap-3">
              <Loader2 className="w-6 h-6 animate-spin text-[#0D9488]" />
              <span className="text-sm font-medium">Loading workspace...</span>
            </div>
          ) : !activeJob ? (
            <div className="max-w-2xl mx-auto mt-10 rounded-2xl bg-white border border-slate-200 p-10 text-center shadow-2xs space-y-5">
              <div className="w-14 h-14 rounded-2xl bg-[#0F172A] text-[#2DD4BF] flex items-center justify-center mx-auto shadow-sm">
                <Sparkles className="w-7 h-7" />
              </div>
              <div className="space-y-2">
                <h2 className="text-2xl font-bold text-slate-950">
                  {currentUser
                    ? `Welcome, ${currentUser.name.split(" ")[0]}`
                    : "Ready to screen your first role"}
                </h2>
                <p className="text-sm text-slate-600 max-w-md mx-auto leading-relaxed">
                  Paste a rough job description to generate a bias-checked
                  posting, verified platform links, and weighted rubric—or load
                  a sample role right away.
                </p>
              </div>
              <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setNewJobOpen(true)}
                  className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-[#0D9488] hover:bg-[#0F766E] text-white text-sm font-semibold transition-colors shadow-sm cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                  Create New Job Role
                </button>
                <button
                  type="button"
                  onClick={() => handleTryDemo(false)}
                  disabled={demoLoading}
                  className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-900 text-sm font-semibold transition-colors cursor-pointer disabled:opacity-60"
                >
                  {demoLoading ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <Play className="w-4 h-4 fill-current text-[#0D9488]" />
                  )}
                  {currentUser ? "Load Sample Role" : "Try 1-Click Live Demo"}
                </button>
              </div>
            </div>
          ) : (
            <>
              {activeView === "overview" && (
                <OverviewView
                  job={activeJob}
                  onNavigate={(view) => setActiveView(view)}
                  onSelectCandidate={(candidate) =>
                    setSelectedCandidate(candidate)
                  }
                />
              )}
              {activeView === "screen" && (
                <ScreenView
                  job={activeJob}
                  onCandidatesUpdated={handleCandidatesUpdated}
                  onOpenCandidates={() => setActiveView("candidates")}
                />
              )}
              {activeView === "candidates" && (
                <CandidatesView
                  key={activeJob.id}
                  job={activeJob}
                  onSelectCandidate={(candidate) =>
                    setSelectedCandidate(candidate)
                  }
                  onCandidateUpdated={handleCandidateUpdated}
                  onOpenScreen={() => setActiveView("screen")}
                />
              )}
              {activeView === "rubric" && (
                <JobRubricView
                  job={activeJob}
                  onJobUpdated={handleJobUpdated}
                />
              )}
            </>
          )}
        </main>
      </div>

      {/* Modals & Drawers */}
      <NewJobModal
        open={newJobOpen}
        onClose={() => setNewJobOpen(false)}
        onCreated={handleJobCreated}
      />

      <AuthModal
        open={authModalOpen}
        initialMode={authModalMode}
        onClose={() => setAuthModalOpen(false)}
        onSuccess={handleAuthSuccess}
        onTryDemo={() => handleTryDemo(false)}
      />

      <CandidateDrawer
        candidate={selectedCandidate}
        onClose={() => setSelectedCandidate(null)}
        onUpdated={handleCandidateUpdated}
        onDeleted={handleCandidateDeleted}
      />
    </div>
  );
}