import { PDFDocument, StandardFonts } from "pdf-lib";

export const NOW = new Date("2026-12-13T12:00:00Z");

/** Builds a real, text-based PDF so extraction is tested end to end. */
export async function makePdf(text: string): Promise<Uint8Array<ArrayBuffer>> {
  const doc = await PDFDocument.create();
  const font = await doc.embedFont(StandardFonts.Helvetica);
  let page = doc.addPage([612, 792]);
  let y = 750;
  for (const raw of text.split("\n")) {
    if (y < 50) {
      page = doc.addPage([612, 792]);
      y = 750;
    }
    const line = raw.replace(/[–—]/g, "-").replace(/•/g, "-").replace(/[^\x20-\x7E]/g, "");
    if (line) page.drawText(line, { x: 40, y, size: 9, font });
    y -= 13;
  }
  return new Uint8Array(await doc.save());
}

/** A PDF with pages but no text layer, like a scanned document. */
export async function makeBlankPdf(): Promise<Uint8Array<ArrayBuffer>> {
  const doc = await PDFDocument.create();
  doc.addPage([612, 792]);
  return new Uint8Array(await doc.save());
}

export const STRONG_RESUME = `Sam Lee
sam@example.com | github.com/samlee

EXPERIENCE
Backend Engineer, Ledgerly
Jan 2022 – Present
• Built payment ledger services in TypeScript and Node.js handling 2M transactions per day on PostgreSQL.
• Reduced payment processing failures by 35% by adding monitoring with Datadog and automated retries.
• Designed GraphQL and REST APIs used by 40 internal teams, documented with OpenAPI.
• Containerized 12 services with Docker and deployed them to AWS with GitHub Actions CI/CD.

PROJECTS
Ledger Viz
• Created a React dashboard visualizing ledger balances for 500 beta users.

EDUCATION
B.S. Computer Science, State University, 2021

SKILLS
TypeScript, JavaScript, Node.js, PostgreSQL, GraphQL, Docker, AWS, React, Git, Kubernetes`;

export const WEAK_RESUME = `Pat Doe

EXPERIENCE
Office Assistant
2021 - 2022
• Responsible for filing documents.
• Helped with scheduling.

SKILLS
Microsoft Word, typing`;

export const JOB = `Backend Engineer, Payments

Requirements
- 3+ years of experience building backend services
- Strong TypeScript and Node.js
- PostgreSQL and REST API design
- Experience with payment systems and ledgers

Nice to have
- GraphQL
- Kubernetes or Docker

Benefits
Great health insurance and a Python learning stipend.`;
