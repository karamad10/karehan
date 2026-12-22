// B4 · Strict upload checks (pre-launch register K056, K117, K118).
//
// Looks at the actual bytes of an uploaded file, never at its name or the
// Content-Type the phone claimed, and refuses anything that isn't a plain
// document or picture:
//   * the bytes must really be the kind of file the extension says
//   * Word/ODT: no macros, no embedded programs or objects
//   * PDF: no JavaScript, launch actions, embedded files or encryption
//   * RTF: no embedded objects (the classic RTF attack)
//   * text: real text, no binary
//   * pictures: JPEG, PNG, WebP or GIF only
// No dependencies (runs in Deno and in `node --test`), so it is easy to test.
// A virus scanner can be added on top later: see scanner.ts.

export type FileKind = "cv" | "image";
export type CheckResult = { ok: true; type: string } | { ok: false; reason: string; message: string };

export const MAX_BYTES: Record<FileKind, number> = { cv: 10 * 1024 * 1024, image: 10 * 1024 * 1024 };

const CV_EXT = ["pdf", "doc", "docx", "odt", "rtf", "txt"] as const;
const IMAGE_EXT = ["jpg", "jpeg", "png", "webp", "gif"] as const;

const MESSAGES: Record<string, string> = {
  too_big: "This file is too big. Please upload a file under 10 MB.",
  empty: "This file is empty.",
  wrong_type: "This file isn't what its name says. Please upload a real PDF, Word, ODT, RTF or text file.",
  not_allowed: "This kind of file can't be uploaded here.",
  macros: "This document contains macros. Please save it as a plain PDF or Word file without macros and upload it again.",
  embedded: "This document contains an embedded file or program. Please save it as a plain PDF or Word file and upload it again.",
  active_content: "This PDF contains scripts or automatic actions. Please save it again as a plain PDF (for example with \"Print to PDF\") and upload it.",
  encrypted: "This PDF is password-protected. Please upload a version without a password.",
  binary_text: "This text file contains unreadable data. Please upload a PDF or Word file instead.",
  not_image: "This isn't a picture. Please choose a JPEG, PNG, WebP or GIF image.",
  infected: "This file was flagged by our virus scanner and has been removed.",
};

const fail = (reason: string): CheckResult => ({ ok: false, reason, message: MESSAGES[reason] ?? MESSAGES.not_allowed });

const startsWith = (b: Uint8Array, sig: number[], at = 0) => sig.every((v, i) => b[at + i] === v);
const ascii = (b: Uint8Array, from = 0, to = b.length) => {
  let s = "";
  for (let i = from; i < Math.min(to, b.length); i++) s += String.fromCharCode(b[i]);
  return s;
};

/** File names inside a ZIP (Word .docx, .odt), read from its central directory. No unzipping. */
export function zipEntries(b: Uint8Array): string[] | null {
  const dv = new DataView(b.buffer, b.byteOffset, b.byteLength);
  // End of central directory: last 22..65557 bytes.
  let eocd = -1;
  for (let i = b.length - 22; i >= Math.max(0, b.length - 65557); i--) {
    if (dv.getUint32(i, true) === 0x06054b50) { eocd = i; break; }
  }
  if (eocd < 0) return null;
  const count = dv.getUint16(eocd + 10, true);
  let p = dv.getUint32(eocd + 16, true);
  const names: string[] = [];
  for (let n = 0; n < count; n++) {
    if (p + 46 > b.length || dv.getUint32(p, true) !== 0x02014b50) return null;
    const nameLen = dv.getUint16(p + 28, true);
    const extraLen = dv.getUint16(p + 30, true);
    const commentLen = dv.getUint16(p + 32, true);
    names.push(new TextDecoder().decode(b.subarray(p + 46, p + 46 + nameLen)));
    p += 46 + nameLen + extraLen + commentLen;
  }
  return names;
}

function utf16(s: string): number[] {
  return [...s].flatMap((c) => [c.charCodeAt(0), 0]);
}
function contains(b: Uint8Array, needle: number[]): boolean {
  outer: for (let i = 0; i <= b.length - needle.length; i++) {
    for (let j = 0; j < needle.length; j++) if (b[i + j] !== needle[j]) continue outer;
    return true;
  }
  return false;
}

function checkDocx(b: Uint8Array): CheckResult {
  if (!startsWith(b, [0x50, 0x4b, 0x03, 0x04])) return fail("wrong_type");
  const names = zipEntries(b);
  if (!names || !names.includes("[Content_Types].xml") || !names.some((n) => n === "word/document.xml")) return fail("wrong_type");
  if (names.some((n) => /vbaProject\.bin$|vbaData\.xml$/i.test(n))) return fail("macros");
  if (names.some((n) => /^word\/(embeddings|activeX)\//i.test(n))) return fail("embedded");
  return { ok: true, type: "docx" };
}

function checkOdt(b: Uint8Array): CheckResult {
  if (!startsWith(b, [0x50, 0x4b, 0x03, 0x04])) return fail("wrong_type");
  // The first entry is the uncompressed "mimetype" file.
  if (!ascii(b, 30, 120).includes("mimetypeapplication/vnd.oasis.opendocument.text")) return fail("wrong_type");
  const names = zipEntries(b);
  if (!names) return fail("wrong_type");
  if (names.some((n) => /^(Basic|Scripts)\//i.test(n))) return fail("macros");
  if (names.some((n) => /^Object \d+\/|\.(exe|dll|bat|cmd|js|vbs|ps1|jar|msi|scr)$/i.test(n))) return fail("embedded");
  return { ok: true, type: "odt" };
}

function checkDoc(b: Uint8Array): CheckResult {
  // Old Word: an OLE compound file. Storage names are UTF-16 in its directory.
  if (!startsWith(b, [0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1])) return fail("wrong_type");
  if (!contains(b, utf16("WordDocument"))) return fail("wrong_type");
  // Directory names end in a UTF-16 null; the same word in the CV's own text
  // ("Excel Macros", "VBA") doesn't, so skills in the text don't trip this.
  const entry = (name: string) => contains(b, [...utf16(name), 0, 0]);
  if (entry("Macros") || entry("_VBA_PROJECT") || entry("VBA")) return fail("macros");
  if (entry("ObjectPool")) return fail("embedded");
  return { ok: true, type: "doc" };
}

function checkRtf(b: Uint8Array): CheckResult {
  if (!ascii(b, 0, 6).startsWith("{\\rtf")) return fail("wrong_type");
  const text = ascii(b).toLowerCase();
  if (/\\object\b|\\objdata\b|\\objclass\b|\\objemb\b|\\objlink\b|\\objautlink\b|\\result\\pict.*\\objupdate/.test(text)) return fail("embedded");
  return { ok: true, type: "rtf" };
}

function checkTxt(b: Uint8Array): CheckResult {
  if (b.includes(0) && !(startsWith(b, [0xff, 0xfe]) || startsWith(b, [0xfe, 0xff]))) return fail("binary_text");
  if (startsWith(b, [0xff, 0xfe]) || startsWith(b, [0xfe, 0xff])) return { ok: true, type: "txt" };
  try {
    new TextDecoder("utf-8", { fatal: true }).decode(b);
  } catch {
    // Old Windows text (cp1252/cp1256) is fine as long as it isn't binary.
    let control = 0;
    for (const c of b) if (c < 9 || (c > 13 && c < 32)) control++;
    if (control > b.length / 100) return fail("binary_text");
  }
  return { ok: true, type: "txt" };
}

/** PDF names can be written with #xx escapes (/J#61vaScript): undo them before looking. */
function pdfNames(s: string): string {
  return s.replace(/\/[^\s/<>\[\]()]+/g, (n) => n.replace(/#([0-9a-fA-F]{2})/g, (_, h) => String.fromCharCode(parseInt(h, 16))));
}
const PDF_ACTIVE = /\/(JavaScript|JS|Launch|RichMedia|XFA|SubmitForm|ImportData|GoToE)\b/;
const count = (s: string, re: RegExp) => (s.match(re) ?? []).length;

async function inflate(data: Uint8Array): Promise<string | null> {
  try {
    const stream = new Blob([data]).stream().pipeThrough(new DecompressionStream("deflate"));
    const out = new Uint8Array(await new Response(stream).arrayBuffer());
    return ascii(out, 0, 2_000_000);
  } catch {
    return null;
  }
}

/**
 * Attached files are refused, except Content Credentials (C2PA): the small
 * authenticity label Canva, Adobe and Microsoft add to exported PDFs. It is
 * data, not a program, and found on real CVs.
 */
function hasForeignAttachment(text: string): boolean {
  if (!/\/(EmbeddedFiles?|EF)\b/.test(text)) return false;
  const files = Math.max(count(text, /\/EF\s*<</g), count(text, /\/Type\s*\/EmbeddedFile\b(?!s)/g), 1);
  const credentials = count(text, /\/Subtype\s*\/application\/c2pa\b/g);
  return credentials < files;
}

async function checkPdf(b: Uint8Array): Promise<CheckResult> {
  if (ascii(b, 0, 1024).indexOf("%PDF-") < 0) return fail("wrong_type");
  const raw = ascii(b);
  const plain = pdfNames(raw);
  if (/\/Encrypt\b/.test(plain)) return fail("encrypted");
  // Objects can hide inside compressed object streams: open those too.
  const parts = [plain];
  const objStm = /\/Type\s*\/ObjStm[\s\S]{0,400}?stream\r?\n/g;
  let m: RegExpExecArray | null;
  while ((m = objStm.exec(plain)) && parts.length <= 200) {
    const start = m.index + m[0].length;
    let end = raw.indexOf("endstream", start);
    if (end < 0) break;
    while (end > start && (b[end - 1] === 0x0a || b[end - 1] === 0x0d)) end--; // EOL before "endstream" isn't data
    const inner = await inflate(b.subarray(start, end));
    if (inner) parts.push(pdfNames(inner));
  }
  const all = parts.join("\n");
  if (PDF_ACTIVE.test(all)) return fail("active_content");
  if (hasForeignAttachment(all)) return fail("embedded");
  return { ok: true, type: "pdf" };
}

function checkImage(b: Uint8Array, ext: string): CheckResult {
  const jpeg = startsWith(b, [0xff, 0xd8, 0xff]);
  const png = startsWith(b, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  const webp = ascii(b, 0, 4) === "RIFF" && ascii(b, 8, 12) === "WEBP";
  const gif = ascii(b, 0, 6) === "GIF87a" || ascii(b, 0, 6) === "GIF89a";
  const type = jpeg ? "jpg" : png ? "png" : webp ? "webp" : gif ? "gif" : null;
  if (!type) return fail("not_image");
  // Name and content may disagree on the picture format (phones do that); both must be pictures.
  if (!(IMAGE_EXT as readonly string[]).includes(ext) && ext !== "") return fail("not_image");
  return { ok: true, type };
}

export function extensionOf(path: string): string {
  const m = /\.([a-z0-9]{1,5})$/i.exec(path);
  return m ? m[1].toLowerCase() : "";
}

/** The kind of file each bucket holds, or null for buckets we don't check. */
export function kindForBucket(bucket: string): FileKind | null {
  if (bucket === "cvs") return "cv";
  if (["avatars", "company-logos", "company-media", "post-images"].includes(bucket)) return "image";
  return null;
}

export async function checkFile(bytes: Uint8Array, path: string, kind: FileKind): Promise<CheckResult> {
  if (bytes.length === 0) return fail("empty");
  if (bytes.length > MAX_BYTES[kind]) return fail("too_big");
  const ext = extensionOf(path);
  if (kind === "image") return checkImage(bytes, ext);
  if (!(CV_EXT as readonly string[]).includes(ext)) return fail("not_allowed");
  switch (ext) {
    case "pdf": return await checkPdf(bytes);
    case "docx": return checkDocx(bytes);
    case "odt": return checkOdt(bytes);
    case "doc": return checkDoc(bytes);
    case "rtf": return checkRtf(bytes);
    default: return checkTxt(bytes);
  }
}

export function messageFor(reason: string): string {
  return MESSAGES[reason] ?? MESSAGES.not_allowed;
}
