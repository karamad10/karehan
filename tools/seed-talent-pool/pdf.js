// A small PDF writer, so every seeded candidate has a CV that really opens.
//
// No dependency: a CV here is headings, paragraphs and bullets in one font, and
// that is a few hundred lines of PDF rather than a toolchain. Helvetica is one
// of the 14 fonts every reader has built in, so nothing has to be embedded.

// Helvetica advance widths (per 1000 units) for the printable ASCII range, so
// lines wrap where a reader will actually break them.
const W = [
  278,278,355,556,556,889,667,191,333,333,389,584,278,333,278,278,
  556,556,556,556,556,556,556,556,556,556,278,278,584,584,584,556,
  1015,667,667,722,722,667,611,778,722,278,500,667,556,833,722,778,
  667,778,722,667,611,722,667,944,667,667,611,278,278,278,469,556,
  333,556,556,500,556,556,278,556,556,222,222,500,222,833,556,556,
  556,556,333,500,278,556,500,722,500,500,500,334,260,334,584,
];

function charWidth(code) {
  if (code >= 32 && code <= 126) return W[code - 32];
  return 556; // anything transliterated or unknown
}

function textWidth(str, size) {
  let total = 0;
  for (let i = 0; i < str.length; i++) total += charWidth(str.charCodeAt(i));
  return (total * size) / 1000;
}

// PDF's base encoding is Latin-1; names like "Université" survive, but anything
// outside it would corrupt the stream, so it is folded to ASCII.
function toLatin1(str) {
  return str
    .normalize("NFD").replace(/[̀-ͯ]/g, "")
    .replace(/[‘’]/g, "'")
    .replace(/[“”]/g, '"')
    .replace(/[–—]/g, "-")
    .replace(/•/g, "-")
    .replace(/[^\x20-\x7E]/g, "");
}

function esc(str) {
  return toLatin1(str).replace(/\\/g, "\\\\").replace(/\(/g, "\\(").replace(/\)/g, "\\)");
}

function wrap(text, size, maxWidth) {
  const words = toLatin1(text).split(/\s+/).filter(Boolean);
  const lines = [];
  let line = "";
  for (const word of words) {
    const next = line ? `${line} ${word}` : word;
    if (textWidth(next, size) > maxWidth && line) {
      lines.push(line);
      line = word;
    } else {
      line = next;
    }
  }
  if (line) lines.push(line);
  return lines;
}

const PAGE_W = 595.28; // A4
const PAGE_H = 841.89;
const MARGIN = 56;
const CONTENT_W = PAGE_W - MARGIN * 2;

/**
 * A page builder that flows text downwards and starts a new page when it runs
 * out of room, so a candidate with four jobs does not lose the last one.
 */
function makeDoc() {
  const pages = [];
  let ops = [];
  let y = PAGE_H - MARGIN;

  const newPage = () => { pages.push(ops); ops = []; y = PAGE_H - MARGIN; };
  const room = (needed) => { if (y - needed < MARGIN) newPage(); };

  const text = (str, { size = 10, font = "F1", gap = 0, colour = null, indent = 0 } = {}) => {
    const lines = wrap(str, size, CONTENT_W - indent);
    for (const line of lines) {
      room(size * 1.35);
      ops.push(
        "BT",
        colour ? `${colour} rg` : "0 0 0 rg",
        `/${font} ${size} Tf`,
        `${MARGIN + indent} ${y - size} Td`,
        `(${esc(line)}) Tj`,
        "ET",
      );
      y -= size * 1.35;
    }
    y -= gap;
  };

  const rule = () => {
    room(10);
    ops.push("0.80 0.80 0.80 RG", "0.6 w", `${MARGIN} ${y} m ${PAGE_W - MARGIN} ${y} l S`);
    y -= 10;
  };

  const space = (n) => { y -= n; };

  return {
    text, rule, space,
    finish: () => { pages.push(ops); return pages; },
  };
}

function build(pages) {
  const objects = [];
  const add = (body) => { objects.push(body); return objects.length; };

  const fontRegular = add("<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>");
  const fontBold = add("<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>");

  const contentIds = pages.map((ops) => {
    const stream = ops.join("\n");
    return add(`<< /Length ${Buffer.byteLength(stream, "latin1")} >>\nstream\n${stream}\nendstream`);
  });

  const pagesId = objects.length + pages.length + 1;
  const pageIds = pages.map((_, i) =>
    add(`<< /Type /Page /Parent ${pagesId} 0 R /MediaBox [0 0 ${PAGE_W} ${PAGE_H}] ` +
        `/Resources << /Font << /F1 ${fontRegular} 0 R /F2 ${fontBold} 0 R >> >> ` +
        `/Contents ${contentIds[i]} 0 R >>`));

  const realPagesId = add(`<< /Type /Pages /Kids [${pageIds.map((id) => `${id} 0 R`).join(" ")}] /Count ${pageIds.length} >>`);
  // Fix up the /Parent references now that the Pages object has a number.
  for (const id of pageIds) objects[id - 1] = objects[id - 1].replace(`/Parent ${pagesId} 0 R`, `/Parent ${realPagesId} 0 R`);
  const catalogId = add(`<< /Type /Catalog /Pages ${realPagesId} 0 R >>`);

  let pdf = "%PDF-1.4\n";
  const offsets = [0];
  objects.forEach((body, i) => {
    offsets.push(Buffer.byteLength(pdf, "latin1"));
    pdf += `${i + 1} 0 obj\n${body}\nendobj\n`;
  });
  const xref = Buffer.byteLength(pdf, "latin1");
  pdf += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  for (let i = 1; i <= objects.length; i++) {
    pdf += `${String(offsets[i]).padStart(10, "0")} 00000 n \n`;
  }
  pdf += `trailer\n<< /Size ${objects.length + 1} /Root ${catalogId} 0 R >>\nstartxref\n${xref}\n%%EOF`;
  return Buffer.from(pdf, "latin1");
}

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
function when(date) {
  if (!date) return "Present";
  const [y, m] = date.split("-");
  return `${MONTHS[Number(m) - 1]} ${y}`;
}

const LEVEL_LABEL = {
  high_school: "High school", diploma: "Diploma", bachelors: "Bachelor's degree",
  masters: "Master's degree", phd: "PhD",
};

function cvFor(person) {
  const doc = makeDoc();

  doc.text(person.fullName, { size: 22, font: "F2" });
  doc.text(person.headline, { size: 12, colour: "0.18 0.36 0.31", gap: 4 });
  doc.text([person.location, person.phone, person.email].filter(Boolean).join("  |  "), { size: 9, colour: "0.45 0.45 0.45" });
  if (person.linkedin) doc.text(person.linkedin, { size: 9, colour: "0.45 0.45 0.45" });
  doc.space(6);
  doc.rule();

  doc.text("PROFILE", { size: 10, font: "F2", gap: 2 });
  doc.text(person.bio, { size: 10, gap: 8 });

  doc.text("EXPERIENCE", { size: 10, font: "F2", gap: 2 });
  for (const job of person.history) {
    doc.text(`${job.title} — ${job.company}`, { size: 10.5, font: "F2" });
    doc.text(`${when(job.start_date)} – ${when(job.end_date)}`, { size: 9, colour: "0.45 0.45 0.45" });
    if (job.description) doc.text(job.description, { size: 10, indent: 0 });
    doc.space(6);
  }

  doc.text("EDUCATION", { size: 10, font: "F2", gap: 2 });
  for (const ed of person.education) {
    doc.text(`${ed.degree}, ${ed.field_of_study}`, { size: 10.5, font: "F2" });
    doc.text(`${ed.institution}  |  ${ed.start_year} – ${ed.end_year}`, { size: 9, colour: "0.45 0.45 0.45" });
    doc.space(5);
  }

  doc.space(3);
  doc.text("SKILLS", { size: 10, font: "F2", gap: 2 });
  doc.text(person.skills.join("  •  "), { size: 10, gap: 8 });

  doc.text("LANGUAGES", { size: 10, font: "F2", gap: 2 });
  doc.text(person.languages.map((l) => `${l.name} (${l.level})`).join("  •  "), { size: 10, gap: 8 });

  if (person.certs.length) {
    doc.text("CERTIFICATIONS", { size: 10, font: "F2", gap: 2 });
    doc.text(person.certs.join("  •  "), { size: 10, gap: 8 });
  }

  doc.text("DETAILS", { size: 10, font: "F2", gap: 2 });
  doc.text([
    `Nationality: ${person.nationality}`,
    `Experience: ${person.years} years`,
    `Education: ${LEVEL_LABEL[person.educationLevel]} in ${person.field}`,
    `Notice period: ${person.noticePeriod.replace(/_/g, " ")}`,
    `Visa: ${person.visaStatus.replace(/_/g, " ")}`,
    person.willingToRelocate ? "Willing to relocate" : "Not looking to relocate",
    person.hasDrivingLicense ? `Driving licence: ${person.drivingLicenseType}` : null,
  ].filter(Boolean).join("  •  "), { size: 10 });

  return build(doc.finish());
}

module.exports = { cvFor };
