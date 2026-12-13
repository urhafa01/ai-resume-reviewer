# Shortlist — AI Resume Reviewer

[![CI](https://github.com/urhafa01/ai-resume-reviewer/actions/workflows/ci.yml/badge.svg)](https://github.com/urhafa01/ai-resume-reviewer/actions/workflows/ci.yml)
[![Live demo](https://img.shields.io/badge/live%20demo-vercel-000?logo=vercel)](https://ai-resume-reviewer-bay.vercel.app)

**Live demo: [ai-resume-reviewer-bay.vercel.app](https://ai-resume-reviewer-bay.vercel.app)**. It runs in demo mode with no API key; click "Load a sample resume and job" to try it.

![Score summary and breakdown](docs/screenshots/02-score-breakdown.png)

Score a resume against a specific job posting with a **transparent, deterministic model**, then get **AI coaching grounded in that analysis**: missing skills, weak bullets, keyword gaps and a prioritised action plan.

Most "AI resume reviewers" send the resume to a model and display whatever number it returns. Shortlist does the opposite. Code computes the score from six published components, so the same input always gives the same result and every point can be explained. The language model only writes the coaching, and it is fenced in: it receives the computed findings, cannot change the score, and its rewrites are checked against the real resume before they reach the screen.

**Stack:** Next.js 16 (App Router) · TypeScript (strict) · Tailwind CSS 4 · OpenAI Responses API with structured outputs · Zod · unpdf · Vitest · Vercel

---

## Screenshots

All screenshots were captured from the live deployment, using the app's built-in fictional sample resume and job posting.

| Skills and keywords, with evidence | Input screen |
|---|---|
| ![Skills match with the evidence panel open](docs/screenshots/03-skills-keywords.png) | ![Input screen with the sample loaded](docs/screenshots/01-input.png) |

| Bullet rewrites | Action plan and gaps |
|---|---|
| ![Bullet impact scores with suggested rewrites](docs/screenshots/04-bullet-rewrites.png) | ![Action plan, strengths and gaps](docs/screenshots/05-action-plan.png) |

| Mobile | Dark theme |
|---|---|
| <img src="docs/screenshots/06-mobile.png" alt="Results on a 390px-wide phone screen" width="280"> | ![Results in the dark theme](docs/screenshots/07-dark.png) |

## Verification status

| Area | Status |
|---|---|
| Deterministic scoring, skill matching, keyword and bullet analysis | Verified: unit tests, plus manual checks on the live site |
| PDF upload and text extraction | Verified: tests with generated PDFs, plus a real upload through the live UI |
| Demo-mode insights (no API key) | Verified on the live deployment |
| Input validation, origin check, body limits, rate limiting | Verified: route-handler tests, plus requests against the live API (400/403/413/415/429) |
| Security headers (CSP, HSTS, frame, referrer, permissions) | Verified on the live deployment |
| Responsive layout (375 px, 390 px, 768 px, desktop) and dark theme | Verified in a real browser against the live site |
| OpenAI request and response handling | Tested against the real OpenAI SDK with a stubbed HTTP layer: strict JSON schema, parsing, error mapping |
| **Live OpenAI calls with a real API key** | **Not yet verified.** The deployment has no key configured. Add `OPENAI_API_KEY` to enable it, then run one analysis to confirm. |

## Features

- **PDF upload and text extraction** on the server, checked by file signature (not by extension), with clear errors for scanned, encrypted or corrupt files. The extracted text can be edited before analysis.
- **Job description parsing**: required and preferred skills are separated by section headings ("Requirements", "Nice to have") and by line cues ("a plus", "preferred"). The parser also reads years of experience and seniority, and skips benefits and EEO text.
- **Explainable fit score (0–100)** with a per-component breakdown, weights and points that add up to the headline number.
- **Evidence-aware skill matching**: a skill used in an experience bullet earns more than one only listed under "Skills". A related skill (MySQL for a PostgreSQL role) earns partial *transferable* credit. Click any skill to see the line that proves it.
- **Domain keyword gaps**: recurring, non-boilerplate terms and phrases from the posting that the resume never uses.
- **Bullet impact rubric**: each bullet is scored on action verb, measurable result, length, passive filler and first person, weakest first.
- **AI suggestions**: a verdict, strengths, ranked gaps with honest next steps, bullet rewrites, a tailored summary and an action plan.
- **Demo mode without an API key**: a rule-based engine produces the same insight shape, so every screen works offline. The score is identical in both modes.
- **Export** the full report as Markdown (download or copy).
- Responsive layout, light and dark themes, keyboard and screen-reader friendly controls.

## How the score works

| Component | Weight | What it measures |
|---|---:|---|
| Required skills | 40% | Coverage of required skills. Demonstrated = 100% credit, listed only = 70%, transferable = 40%, missing = 0. Soft skills count half; skills the posting repeats count more. |
| Preferred skills | 10% | The same evidence rules for nice-to-haves. |
| Domain keywords | 15% | Weighted share of the posting's most frequent domain terms (unigrams and two-word phrases) present in the resume. |
| Bullet impact | 20% | Average rubric score of experience and project bullets: action verb 30, measurable result 35, 8–35 words 15, no filler 10, no first person 10. |
| Experience fit | 10% | Dated experience (overlapping roles merged) against the years required. For internships and entry-level roles without a requirement, experience or projects count. |
| Structure & ATS readiness | 5% | Standard sections, contact details and a length of 250–1,100 words. |

When a component does not apply (for example, the posting states no years requirement), its weight is **redistributed proportionally** across the rest, so how a posting is written never quietly caps the achievable score. Bands: 85+ excellent, 70–84 strong, 50–69 moderate, under 50 weak.

Skills are matched against a curated taxonomy of 130+ technologies and practices with aliases ("Postgres" → PostgreSQL, "K8s" → Kubernetes). Ambiguous words are matched case-sensitively with strict boundaries, so "Go", "React", "Excel" and "Spring" don't fire on ordinary English ("go to market", "excel at", "Spring 2025").

The full methodology is also shown in the app, under the score breakdown.

## Architecture

```mermaid
flowchart LR
  subgraph Browser
    UI[React client UI]
  end
  subgraph "Next.js server (route handlers)"
    EX["/api/extract<br/>signature check · unpdf"]
    AN["/api/analyze<br/>origin check · rate limit · Zod"]
    ST["/api/status"]
    ENG["Deterministic engine<br/>parse → match → score"]
    RED[PII redaction]
    AI["Insight provider<br/>OpenAI or rules"]
    GR["Grounding<br/>verify originals · flag new numbers"]
  end
  OAI[(OpenAI Responses API)]

  UI -- PDF --> EX -- text --> UI
  UI -- resume + job --> AN --> ENG --> AI
  AI --> RED --> OAI --> GR
  AI -. no key or provider error .-> GR
  GR -- report + insights --> UI
  UI --> ST
```

```
src/
├── app/
│   ├── api/analyze/route.ts   POST: validate → score → insights
│   ├── api/extract/route.ts   POST: multipart PDF → text
│   ├── api/status/route.ts    GET: is live AI configured?
│   └── page.tsx, layout.tsx, globals.css (design tokens)
├── components/                Client UI: inputs, result panels, primitives
└── lib/
    ├── analysis/              Pure, deterministic engine (no I/O)
    │   ├── taxonomy.ts        Skills, aliases, families
    │   ├── skills.ts          Compiled matchers
    │   ├── resume.ts          Sections, bullets, date ranges, contact
    │   ├── job.ts             Required/preferred, years, seniority, keywords
    │   ├── bullets.ts         Impact rubric
    │   └── score.ts           Scoring model and report assembly
    ├── ai/                    Prompt, schema, OpenAI call, demo engine, grounding
    ├── server/                Errors, guards, rate limiting, PDF, redaction (server-only)
    ├── client/api.ts          Typed fetch wrapper
    ├── report-markdown.ts     Export
    └── validation.ts          Zod request schemas
tests/                         Vitest: engine, AI layer, PDF, route handlers
```

## Key technical decisions

**1. The model writes, code scores.** An LLM score is non-reproducible and can't be explained. Putting the score in pure TypeScript makes it testable (there are determinism tests), auditable in the UI, and free. The model gets a digest of the computed findings and is told to treat them as ground truth.

**2. Grounding checks on model output.** After parsing, each bullet rewrite's "original" must match a real resume bullet by token overlap, or it is dropped. Any number in a rewrite that is neither in the original nor inside a `[placeholder]` is flagged in the UI as "verify before using". The prompt also forbids invented metrics, but a check in code doesn't depend on the model obeying.

**3. Structured outputs with one schema for both providers.** `zodTextFormat` turns the Zod schema into a strict JSON schema for the Responses API, and the same schema validates the demo engine's output in tests. The UI therefore has a single, typed contract whichever provider ran.

**4. Graceful degradation.** If the provider times out, rate limits or returns unparsable output, the request still succeeds with rule-based insights and a visible warning. The score is still valid without the model.

**5. Privacy by default.** PDFs are processed in memory and never written to disk or logged. Emails, phone numbers and profile URLs are redacted before any text leaves the server. OpenAI requests use `store: false`.

**6. Defence in depth for a public API key.** The key is read only in `server-only` modules and is never in a response (tested). The API rejects cross-origin browser requests, rate limits per client, caps body size before parsing, and validates every field with Zod. Errors are mapped to stable codes, and provider messages are logged on the server rather than sent to the client. A strict CSP and security headers are set in `next.config.ts`.

**7. Prompt-injection hygiene.** Resume and job text are wrapped in delimiter tags that untrusted content can't close, and the system prompt tells the model to treat their contents as data.

## Getting started

Requires Node.js 20.9+ (22 recommended).

```bash
npm install
cp .env.example .env.local   # optional: add OPENAI_API_KEY for live AI
npm run dev                  # http://localhost:3000
```

Without a key the app runs in **demo mode**. Click "Load a sample resume and job" to try it immediately.

| Variable | Required | Default | Purpose |
|---|---|---|---|
| `OPENAI_API_KEY` | No | — | Enables model-written insights. Server-side only. |
| `OPENAI_MODEL` | No | `gpt-5.4-mini` | Any Responses API model that supports structured outputs. |
| `DEMO_MODE` | No | `false` | `true` forces demo mode even when a key is set. |
| `ALLOWED_ORIGINS` | No | — | Extra origins allowed to call the API, comma-separated. |

## Scripts

| Command | What it does |
|---|---|
| `npm run dev` | Development server |
| `npm run build` / `npm start` | Production build / server |
| `npm run lint` | ESLint (Next.js core-web-vitals + TypeScript rules) |
| `npm run typecheck` | Generates route types, then `tsc --noEmit` |
| `npm test` | Vitest suite |
| `npm run test:coverage` | Suite with V8 coverage |
| `npm run check` | Lint, typecheck and tests together |

## Testing

77 tests across 10 files, about 93% statement coverage of `src/lib` and the API routes:

- **Engine:** alias and boundary matching (Java vs JavaScript, C vs C++/C#, "Go" vs "go"), section and bullet parsing including wrapped PDF lines, overlapping date ranges, required/preferred classification, keyword quality, rubric scoring, weight redistribution, determinism, and strong-vs-weak ranking.
- **AI layer:** grounding (dropping hallucinated originals, flagging invented numbers), prompt fencing, demo output conforming to the model schema, provider fallback, and redaction of what is sent.
- **OpenAI SDK contract:** the real SDK runs against a stubbed `fetch`. This checks the generated strict JSON schema, response parsing, and that a rejected key produces a safe error message.
- **PDF:** real PDFs generated with `pdf-lib`, plus non-PDF, empty, oversized, text-less and corrupt inputs.
- **Route handlers:** demo-mode success, field validation, malformed JSON, body limits, cross-origin blocking, per-client rate limits, multipart upload errors, and the status endpoint never exposing the key.

CI (`.github/workflows/ci.yml`) runs lint, typecheck, tests with coverage and a production build on every push and pull request.

## API

All endpoints return JSON. Errors have the shape `{ "error": { "code", "message", "details?" } }`.

**`POST /api/extract`**: multipart form with a `file` field (PDF, ≤ 4 MB, first 10 pages).
→ `{ text, pages, pagesRead, characters, fileName }`
Errors: `400 invalid_request`, `413 payload_too_large`, `415 unsupported_media_type`, `422 pdf_unreadable | pdf_no_text`, `429 rate_limited`.

**`POST /api/analyze`**: `{ resumeText: string (200–30,000 chars), jobDescription: string (150–20,000 chars), demo?: boolean }`
→ `{ report, insights, meta: { source: "openai" | "demo", model, redactions, warnings, durationMs } }`
Errors: `400 invalid_request` (with `details.fields`), `403 forbidden_origin`, `413`, `429`.

**`GET /api/status`** → `{ aiEnabled: boolean, model: string | null }`

## Deployment

The live demo runs on Vercel's free Hobby plan with **no environment variables**, which is what puts it in demo mode.

### Vercel (recommended)

1. Push the repository to GitHub.
2. In Vercel, choose **Add New → Project** and import the repository. The framework preset is detected automatically.
3. Optionally add `OPENAI_API_KEY` (and `OPENAI_MODEL`) under **Settings → Environment Variables**. Without them the deployment runs in demo mode.
4. Deploy. If you use preview domains that call a production API, add them to `ALLOWED_ORIGINS`.

### Any Node.js host

```bash
npm ci
npm run build
PORT=3000 npm start
```

Run it behind a reverse proxy that sets `X-Forwarded-For` so rate limiting sees real client IPs.

### Production notes

- **Rate limiting** is in-memory and per instance, which protects a single server or a hobby deployment. For serverless at scale, back `RateLimiter.check` with a shared store such as Upstash Redis. The interface is already isolated for that.
- **Spend control:** set a monthly budget and usage alerts on the OpenAI project that owns the key.
- **Body size:** uploads are capped at 4 MB, below Vercel's 4.5 MB request-body limit, so users always get the app's own error message.

## Limitations and roadmap

- Lexical skill matching can't recognise a skill described without its name ("built a container orchestration layer"). Embedding-based semantic matching is the natural next step, kept separate from the scoring core.
- Text-based PDFs only. Scanned resumes would need OCR.
- English-language resumes and postings.
- Ideas: DOCX upload, side-by-side comparison of several postings, highlighting matches inside the resume text, and saved history with authentication.

## Author

Built by [@urhafa01](https://github.com/urhafa01).

## Disclaimer

Scores are guidance for improving a resume, not a prediction of hiring outcomes. Sample data in the app is fictional.
