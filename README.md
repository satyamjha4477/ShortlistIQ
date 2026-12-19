# ShortlistIQ

**Evidence-first AI HR Recruiter Agent — screen faster, explain every score.**

ShortlistIQ turns a rough job description into a bias-checked job posting, verified publishing platform recommendations, a live-tunable 4-axis scoring rubric, a ranked candidate shortlist backed by verbatim resume quotes, tailored interview questions, and ready-to-send outreach emails inside one workspace.

**Live App:** https://shortlistiq-beta.vercel.app

> Built for the **SuperKreatives Buildathon**.

---

## Core Workflow

1. **Generate Posting, Platforms & Rubric** — Paste a raw job brief (with optional company context) to generate a structured, inclusive job posting, flagged non-inclusive phrasing with suggested replacements, verified employer portal recommendations, and a 4-axis weighted rubric.
2. **Edit & Publish** — Edit the posting headline and body directly, persist changes to PostgreSQL, copy clean Markdown, and jump straight to recommended job boards via real employer posting URLs.
3. **Batch Screen with Proof** — Upload up to 10 resumes at a time (`PDF`, `DOCX`, `TXT`, or `MD`, up to 4 MB each) or paste resume text. Supports duplicate detection via content hashing and an optional **Blind Screening Mode**.
4. **Verify Scores & Compare** — Every candidate card displays its exact score formula (`Skills`, `Experience`, `Projects`, `Communication`), verbatim quotes from the uploaded resume, severity-tagged gaps (`CRITICAL`, `MODERATE`, `MINOR`), and an anti-stuffing / prompt-injection indicator. Filter by tier, minimum score, pipeline stage, or flagged status, and compare 2–3 candidates side by side.
5. **Re-Rank Live** — Adjust rubric weights and click **Save & Re-Rank** to recalculate every candidate's overall score and tier inside a single database transaction.
6. **Interview, Outreach & Export** — Inspect the 4-axis score radar, review targeted interview questions, update pipeline stages (`NEW`, `SHORTLISTED`, `SCREEN`, `HOLD`, `REJECTED`), save recruiter notes, draft AI-generated outreach emails (`INTERVIEW`, `REJECTION`, `CLARIFICATION` in `WARM`, `PROFESSIONAL`, or `DIRECT` tones), and export the ranked shortlist to CSV.

---

## Dual-Mode Access (Guest Demo + Private Accounts)

* **1-Click Live Demo (Guest Mode):** Judges and evaluators can click **Try 1-Click Live Demo** with zero signup required. It opens the pre-seeded **AI-First Software Engineer** role with 4 realistic candidates, including a prompt-injection stress test:
  * **Ananya Mehta (93 — Strong Match):** Production TypeScript, Prisma, PostgreSQL, and LLM engineering.
  * **Rohan Kapoor (82 — Strong Match):** Full-stack AI builder on React, Node, Vercel, and Neon.
  * **David Chen (61 — Potential):** Strong Python ML background, lighter on full-stack TypeScript.
  * **Vikram Sharma (31 — Weak Fit, Flagged):** Prompt-injection attempt and keyword stuffing caught and flagged.
  * The **Reset Sample Demo** button restores the default 4 candidates without affecting custom roles.
* **Private Recruiter Workspaces (JWT Auth):** Users can optionally sign in or create an account to manage isolated private roles, rubrics, candidates, and CSV exports scoped to their account (`userId`).

---

## Key Capabilities

* **Verified Platform Recommendation Engine (`server/lib/platforms.ts`):** Matches each role against a curated registry of 10 real employer portal URLs (including Naukri.com, Instahyre, Cutshort, and LinkedIn) with fit labels, pricing notes, and posting tips.
* **Transparent Score Math:** Displays the live weighted equation directly on each candidate card so hiring managers can audit every score.
* **Blind Screening Mode:** Redacts candidate names, emails, phones, profile links, and pronouns before AI evaluation and stores redacted filenames (`redacted_resume.<ext>`).
* **Anti-Stuffing & Prompt-Injection Guard:** Flags hidden instructions attempting to manipulate AI scores and unsubstantiated keyword walls.
* **Duplicate Prevention:** Uses content hashing with a composite unique constraint (`jobId`, `contentHash`) to prevent re-screening identical resumes for the same role.
* **CSV Formula Escaping:** Prefixes spreadsheet formula triggers (`=`, `+`, `-`, `@`, `\t`, `\r`) with a single quote (`'`) before export, with UTF-8 encoding for Excel compatibility.

---

## Tech Stack

| Layer | Technology |
| --- | --- |
| **Frontend** | React 19, TypeScript, Vite 8, Tailwind CSS v4, `lucide-react` |
| **Backend** | Express 5 (bundled via `esbuild` to `api/index.js` ESM serverless function) |
| **AI Layer** | `@google/genai` (Gemini API with model fallback; default `gemini-3.5-flash-lite`) |
| **Database** | PostgreSQL on Neon (`sin1`), Prisma v7 (`@prisma/client` + `@prisma/adapter-neon`) |
| **Auth** | `jose` (HS256 JWT) + Node `crypto.scryptSync` salted password hashing |
| **Parsing & Validation** | `unpdf` (PDF), `mammoth` (DOCX), `multer`, `zod` |
| **Hosting** | Vercel (static SPA + `/api/*` serverless rewrite) |

---

## Security & Hardening

* **Session Security:** JWTs are stored exclusively in `HttpOnly`, `SameSite=Lax`, and `Secure` (in production) cookies (`shortlistiq_session`, 7-day expiry) — never in `localStorage`.
* **Password Hashing:** Per-user 16-byte random salt with `scryptSync` and constant-time comparison via `timingSafeEqual`.
* **Tenant Isolation:** Every job, screening, rubric update, email draft, and CSV export verifies `job.userId === currentUserId` (`null` for Guest Mode).
* **Upload & Payload Limits:** In-memory `multer` uploads restricted to `.pdf`, `.docx`, `.txt`, and `.md`, capped at 4 MB per file and 10 files per batch; JSON payload limit set to 2 MB; extracted resume text capped at 25,000 characters for AI prompts and 30,000 characters for storage.
* **HTTP Headers & Validation:** Disables `X-Powered-By`, sets `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, and `Referrer-Policy: strict-origin-when-cross-origin`, validates inputs with Zod, and masks internal stack traces in production.

---

## Project Structure

```text
ShortlistIQ/
├── api/
│   └── index.js                # Bundled ESM serverless handler (generated by esbuild)
├── prisma/
│   └── schema.prisma           # User, Job, and Candidate models (PostgreSQL)
├── server/
│   ├── index.ts                # Express 5 routes, auth middleware, screening, CSV export
│   └── lib/
│       ├── auth.ts             # scryptSync hashing & jose HttpOnly JWT helpers
│       ├── db.ts               # Prisma v7 client configured for Neon
│       ├── demo-data.ts        # Pre-seeded AI-First Software Engineer role & 4 CVs
│       ├── gemini.ts           # Gemini API artifact generation, screening & email drafts
│       ├── parser.ts           # PDF/DOCX/TXT extraction, hashing & blind redaction
│       ├── platforms.ts        # 10 verified employer portal URLs & matching logic
│       └── schemas.ts          # Zod schemas & weighted score calculation
├── src/
│   ├── App.tsx                 # App shell, / and /app routing, auth & workspace state
│   ├── types.ts                # Shared TypeScript interfaces
│   ├── lib/api.ts              # Typed fetch client (same-origin cookies) & UI helpers
│   └── components/
│       ├── AuthModal.tsx       # Sign In / Create Account modal
│       ├── CandidateDrawer.tsx # Evidence quotes, radar chart, interview Qs, outreach email
│       ├── CandidatesView.tsx  # Filters, score math, side-by-side compare modal, CSV
│       ├── JobRubricView.tsx   # Editable posting, platform cards, live weight sliders
│       ├── LandingPage.tsx     # Marketing hero, 1-click demo & sign-in CTAs
│       ├── NewJobModal.tsx     # Raw JD -> generated posting, platforms & rubric
│       ├── OverviewView.tsx    # Pipeline metrics & quick actions
│       ├── RadarChart.tsx      # 4-axis candidate score visualization
│       └── ScreenView.tsx      # Batch file upload / text paste + blind screening toggle
└── package.json
```

---

## Local Development

### Prerequisites

* **Node.js** `26.x` (as specified in `package.json`)
* **PostgreSQL database** (e.g., [Neon](https://neon.tech))
* **Google Gemini API key**

### Environment Variables

Create a `.env` file in the project root:

```env
DATABASE_URL="postgresql://user:password@host/dbname?sslmode=require"
GEMINI_API_KEY="your_gemini_api_key"
GEMINI_MODEL="gemini-3.5-flash-lite"
JWT_SECRET="your_64_char_hex_secret"
PORT=3001
```

Generate a strong `JWT_SECRET` with:

```bash
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

### Install, Push Schema & Run

```bash
npm install
npm run db:push
npx prisma generate
npm run dev
```

* Frontend runs via Vite; API listens on `http://localhost:3001`.
* Verify DB and model configuration anytime via `GET /api/health`.

### Build & Typecheck

```bash
npm run typecheck
npm run build
```

`npm run build` runs `prisma generate`, builds the Vite frontend, and bundles `server/index.ts` into `api/index.js` via `esbuild`.

---

## Production Deployment (Vercel)

1. Connect the repository to Vercel and add `DATABASE_URL`, `GEMINI_API_KEY`, `GEMINI_MODEL`, and `JWT_SECRET` (unquoted) in **Settings → Environment Variables**.
2. Deploy — Vercel builds the SPA and serves `/api/*` via the bundled `api/index.js` serverless function.
3. **Recommended safeguard:** Add a Vercel Firewall / WAF rate-limit rule on `Request Path starts with /api/` (e.g., 30 req/min per IP) to protect Gemini API quota on public demo traffic.

---

## Disclaimer

ShortlistIQ is an independent prototype built for the SuperKreatives Buildathon and is not affiliated with, endorsed by, or connected to any commercial product or company sharing a similar name.