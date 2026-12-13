import { LogoMark, ShieldIcon } from "@/components/icons";
import { ReviewerApp } from "@/components/reviewer-app";

const PRINCIPLES = [
  {
    title: "A score you can audit",
    body: "Deterministic code computes the fit score from six published, weighted components. Same input, same number.",
  },
  {
    title: "Evidence, not keywords",
    body: "A skill used in a project bullet earns more than one listed in a skills block. Related skills earn partial credit.",
  },
  {
    title: "AI that can't make things up",
    body: "Suggestions are grounded in the analysis, numbers are placeholders, and rewrites are checked against your bullets.",
  },
];

export default function Home() {
  return (
    <>
      <header className="border-b border-line bg-surface/70 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3.5 sm:px-6">
          <div className="flex items-center gap-2.5">
            <LogoMark className="text-[28px]" />
            <span className="text-[15px] font-semibold tracking-tight text-ink">Shortlist</span>
            <span className="hidden text-sm text-muted sm:inline">AI resume reviewer</span>
          </div>
          <a href="#how-it-works" className="text-sm text-muted hover:text-ink">
            How it works
          </a>
        </div>
      </header>

      <main className="mx-auto w-full max-w-6xl flex-1 px-4 pb-16 pt-10 sm:px-6 sm:pt-14">
        <div className="mb-10 max-w-3xl">
          <h1 className="text-3xl font-semibold tracking-tight text-ink sm:text-[2.6rem] sm:leading-[1.1]">
            See your resume the way the hiring checklist does.
          </h1>
          <p className="mt-4 text-base leading-relaxed text-ink-2 sm:text-lg">
            Upload your resume and paste a job description. Get a transparent fit score, the skills and keywords you are missing,
            and specific rewrites for your weakest bullets.
          </p>
        </div>

        <ReviewerApp />

        <section id="how-it-works" className="mt-16 scroll-mt-8">
          <h2 className="text-lg font-semibold tracking-tight text-ink">How it works</h2>
          <div className="mt-4 grid gap-4 md:grid-cols-3">
            {PRINCIPLES.map((p, i) => (
              <div key={p.title} className="rounded-2xl border border-line bg-surface p-5">
                <p className="text-xs font-medium text-muted">0{i + 1}</p>
                <h3 className="mt-1 text-sm font-semibold text-ink">{p.title}</h3>
                <p className="mt-1.5 text-sm leading-relaxed text-ink-2">{p.body}</p>
              </div>
            ))}
          </div>
        </section>
      </main>

      <footer className="border-t border-line">
        <div className="mx-auto flex max-w-6xl flex-col gap-2 px-4 py-6 text-xs text-muted sm:flex-row sm:items-center sm:justify-between sm:px-6">
          <p className="inline-flex items-center gap-1.5">
            <ShieldIcon className="text-sm" />
            Files are processed in memory and never stored. Contact details are redacted before any text reaches the AI provider.
          </p>
          <p>Scores are guidance, not a hiring decision.</p>
        </div>
      </footer>
    </>
  );
}
