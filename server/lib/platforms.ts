import type { PlatformRec } from "./schemas";

export interface PlatformCatalogItem {
  id:
    | "linkedin"
    | "naukri"
    | "indeed"
    | "wellfound"
    | "instahyre"
    | "cutshort"
    | "hirist"
    | "foundit"
    | "unstop"
    | "internshala";
  name: string;
  category: string;
  url: string;
  pricingNote: string;
  bestFor: string;
  matchKeywords: string[];
}

export const PLATFORM_CATALOG: readonly PlatformCatalogItem[] = [
  {
    id: "linkedin",
    name: "LinkedIn",
    category: "Professional & Global Network",
    url: "https://business.linkedin.com/in/en/hire/post-jobs",
    pricingNote: "Free basic listing + paid boost",
    bestFor:
      "Experienced engineers, product/design, remote & global roles, mid-to-senior hiring",
    matchKeywords: ["linkedin"],
  },
  {
    id: "naukri",
    name: "Naukri.com",
    category: "India Broad Job Portal",
    url: "https://www.naukri.com/recruit/free-job-posting",
    pricingNote: "Free job posting + paid recruiter suites",
    bestFor:
      "India-based IT & non-IT roles, mid/senior talent, high applicant volume across Indian cities",
    matchKeywords: ["naukri"],
  },
  {
    id: "indeed",
    name: "Indeed India",
    category: "High-Reach Job Aggregator",
    url: "https://in.indeed.com/hire/post-job",
    pricingNote: "Free tier + sponsored posts (also distributes to Glassdoor)",
    bestFor:
      "Broad India & global discovery, SMB/enterprise roles, operations, sales, general hiring",
    matchKeywords: ["indeed", "glassdoor"],
  },
  {
    id: "wellfound",
    name: "Wellfound",
    category: "Startup & Tech Talent",
    url: "https://wellfound.com/recruit/all-features/post-a-job",
    pricingNote: "Unlimited free job postings + optional promo",
    bestFor:
      "Startups, founding engineers, AI/ML builders, product/design, remote-first tech roles",
    matchKeywords: ["wellfound", "angellist"],
  },
  {
    id: "instahyre",
    name: "Instahyre",
    category: "India Curated Tech Hiring",
    url: "https://www.instahyre.com/employers/register/",
    pricingNote: "Curated employer plans",
    bestFor:
      "India product companies and funded startups hiring vetted mid-to-senior software/AI engineers",
    matchKeywords: ["instahyre"],
  },
  {
    id: "cutshort",
    name: "Cutshort",
    category: "India Tech & AI Startups",
    url: "https://cutshort.io/hire",
    pricingNote: "Free to start + paid tiers",
    bestFor:
      "Fast-moving Indian tech startups hiring full-stack, AI, and product roles with quick shortlisting",
    matchKeywords: ["cutshort"],
  },
  {
    id: "hirist",
    name: "hirist.com",
    category: "India Premium Tech Niche",
    url: "https://recruit.hirist.com/",
    pricingNote: "Tech recruiter plans",
    bestFor:
      "Specialized Indian tech roles (ML/AI, DevOps, backend, mobile, IIT/NIT & product talent)",
    matchKeywords: ["hirist"],
  },
  {
    id: "foundit",
    name: "foundit",
    category: "India Enterprise & IT Services",
    url: "https://recruiter.foundit.in/",
    pricingNote: "Paid & custom enterprise plans",
    bestFor:
      "Enterprise IT, consulting, finance, and experienced corporate roles in India & APAC",
    matchKeywords: ["foundit", "monster"],
  },
  {
    id: "unstop",
    name: "Unstop",
    category: "India Campus & Early Talent",
    url: "https://unstop.com/employers/ai-sourcing-agent/jobs-internships-listings-jobboard",
    pricingNote: "Free job & internship listings",
    bestFor:
      "Students, freshers, campus drives, hackathons, entry-level SDE & internship roles in India",
    matchKeywords: ["unstop"],
  },
  {
    id: "internshala",
    name: "Internshala",
    category: "India Internships & Freshers",
    url: "https://internshala.com/employer",
    pricingNote: "First posting free + paid plans",
    bestFor:
      "Internships, college students, and 0–1 year entry-level tech, marketing, and operations roles",
    matchKeywords: ["internshala"],
  },
] as const;

export const PLATFORM_IDS = PLATFORM_CATALOG.map((p) => p.id);

export const PLATFORM_BY_ID = new Map<string, PlatformCatalogItem>(
  PLATFORM_CATALOG.map((p) => [p.id, p]),
);

export function formatCatalogForPrompt(): string {
  return PLATFORM_CATALOG.map(
    (p) =>
      `- id: "${p.id}" | name: ${p.name} | category: ${p.category} | bestFor: ${p.bestFor} | pricing: ${p.pricingNote}`,
  ).join("\n");
}

function matchCatalogItem(platform: Partial<PlatformRec>): PlatformCatalogItem | undefined {
  if (platform.platformId) {
    const byId = PLATFORM_BY_ID.get(platform.platformId.toLowerCase());
    if (byId) return byId;
  }
  const lowerName = (platform.name ?? "").toLowerCase();
  if (!lowerName) return undefined;
  return PLATFORM_CATALOG.find((item) =>
    item.matchKeywords.some((kw) => lowerName.includes(kw)),
  );
}

export function enrichPlatforms(raw: unknown): PlatformRec[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((item): item is Record<string, unknown> => Boolean(item && typeof item === "object"))
    .map((item) => {
      const base: PlatformRec = {
        platformId: typeof item.platformId === "string" ? item.platformId : undefined,
        name: String(item.name ?? "Job Portal"),
        category: String(item.category ?? "Job Board"),
        reason: String(item.reason ?? ""),
        estimatedFit:
          item.estimatedFit === "HIGH" ||
          item.estimatedFit === "MEDIUM" ||
          item.estimatedFit === "NICHE"
            ? item.estimatedFit
            : "MEDIUM",
        postingTip: String(item.postingTip ?? ""),
        url: typeof item.url === "string" ? item.url : undefined,
        pricingNote: typeof item.pricingNote === "string" ? item.pricingNote : undefined,
      };

      const matched = matchCatalogItem(base);
      if (!matched) return base;

      return {
        ...base,
        platformId: matched.id,
        url: matched.url,
        pricingNote: base.pricingNote ?? matched.pricingNote,
      };
    });
}