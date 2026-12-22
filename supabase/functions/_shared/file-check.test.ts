// Run: node --test supabase/functions/_shared/file-check.test.ts
import { test } from "node:test";
import assert from "node:assert/strict";
import { checkFile, kindForBucket, zipEntries } from "./file-check.ts";

const enc = (s: string) => new TextEncoder().encode(s);
const latin1 = (s: string) => Uint8Array.from(s, (c) => c.charCodeAt(0));
const concat = (...parts: Uint8Array[]) => {
  const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
  let o = 0;
  for (const p of parts) { out.set(p, o); o += p.length; }
  return out;
};

/** A real (stored, uncompressed) ZIP with these files, like a .docx or .odt. */
function zip(files: [string, string][]): Uint8Array {
  const locals: Uint8Array[] = [];
  const centrals: Uint8Array[] = [];
  let offset = 0;
  for (const [name, body] of files) {
    const n = enc(name);
    const data = enc(body);
    const local = new Uint8Array(30 + n.length);
    const lv = new DataView(local.buffer);
    lv.setUint32(0, 0x04034b50, true);
    lv.setUint32(18, data.length, true);
    lv.setUint32(22, data.length, true);
    lv.setUint16(26, n.length, true);
    local.set(n, 30);
    const central = new Uint8Array(46 + n.length);
    const cv = new DataView(central.buffer);
    cv.setUint32(0, 0x02014b50, true);
    cv.setUint32(20, data.length, true);
    cv.setUint32(24, data.length, true);
    cv.setUint16(28, n.length, true);
    cv.setUint32(42, offset, true);
    central.set(n, 46);
    locals.push(local, data);
    centrals.push(central);
    offset += local.length + data.length;
  }
  const cd = concat(...centrals);
  const eocd = new Uint8Array(22);
  const ev = new DataView(eocd.buffer);
  ev.setUint32(0, 0x06054b50, true);
  ev.setUint16(8, files.length, true);
  ev.setUint16(10, files.length, true);
  ev.setUint32(12, cd.length, true);
  ev.setUint32(16, offset, true);
  return concat(...locals, cd, eocd);
}

const DOCX = [["[Content_Types].xml", "<Types/>"], ["word/document.xml", "<w:document/>"]] as [string, string][];
const ODT = [["mimetype", "application/vnd.oasis.opendocument.text"], ["content.xml", "<office:document-content/>"]] as [string, string][];
const utf16z = (s: string) => Uint8Array.from([...s].flatMap((c) => [c.charCodeAt(0), 0]).concat([0, 0]));
const OLE = Uint8Array.from([0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1]);
const pdf = (body: string) => latin1(`%PDF-1.7\n1 0 obj\n<< /Type /Catalog ${body} >>\nendobj\ntrailer\n<< /Root 1 0 R >>\n%%EOF`);

async function deflate(s: string): Promise<Uint8Array> {
  const stream = new Blob([enc(s)]).stream().pipeThrough(new CompressionStream("deflate"));
  return new Uint8Array(await new Response(stream).arrayBuffer());
}

const ok = async (bytes: Uint8Array, path: string, kind: "cv" | "image" = "cv") => {
  const r = await checkFile(bytes, path, kind);
  assert.equal(r.ok, true, JSON.stringify(r));
};
const refused = async (bytes: Uint8Array, path: string, reason: string, kind: "cv" | "image" = "cv") => {
  const r = await checkFile(bytes, path, kind);
  assert.equal(r.ok, false, `${path} should be refused`);
  if (!r.ok) {
    assert.equal(r.reason, reason);
    assert.ok(r.message.length > 10);
  }
};

test("plain CVs of every allowed type pass", async () => {
  await ok(pdf("/Pages 2 0 R"), "u/cv.pdf");
  await ok(zip(DOCX), "u/cv.docx");
  await ok(zip(ODT), "u/cv.odt");
  await ok(concat(OLE, utf16z("Root Entry"), utf16z("WordDocument"), latin1(" Skills: Excel Macros, VBA ")), "u/cv.doc");
  await ok(latin1("{\\rtf1\\ansi Jane Doe, Accountant}"), "u/cv.rtf");
  await ok(enc("Jane Doe\nمحاسبة في دبي\n"), "u/cv.txt");
  await ok(latin1("Jane Doe \xe9t\xe9 caf\xe9\r\n"), "u/cv.txt"); // old Windows text
});

test("a renamed program is not a CV", async () => {
  await refused(latin1("MZ\x90\x00 this is an exe"), "u/cv.pdf", "wrong_type");
  await refused(latin1("MZ\x90\x00"), "u/cv.docx", "wrong_type");
  await refused(zip([["evil.exe", "x"]]), "u/cv.docx", "wrong_type");
  await refused(pdf(""), "u/cv.exe", "not_allowed");
  await refused(pdf(""), "u/cv", "not_allowed");
});

test("Word and ODT macros and embedded objects are refused", async () => {
  await refused(zip([...DOCX, ["word/vbaProject.bin", "x"]]), "u/cv.docx", "macros");
  await refused(zip([...DOCX, ["word/embeddings/oleObject1.bin", "x"]]), "u/cv.docx", "embedded");
  await refused(zip([...ODT, ["Basic/Standard/Module1.xml", "x"]]), "u/cv.odt", "macros");
  await refused(zip([...ODT, ["Object 1/content.xml", "x"]]), "u/cv.odt", "embedded");
  await refused(concat(OLE, utf16z("WordDocument"), utf16z("Macros"), utf16z("VBA")), "u/cv.doc", "macros");
  await refused(concat(OLE, utf16z("WordDocument"), utf16z("ObjectPool")), "u/cv.doc", "embedded");
});

test("PDF scripts, actions, attachments and passwords are refused, even when hidden", async () => {
  await refused(pdf("/OpenAction << /S /JavaScript /JS (app.alert(1)) >>"), "u/cv.pdf", "active_content");
  await refused(pdf("/OpenAction << /S /J#61vaScript /JS (x) >>"), "u/cv.pdf", "active_content");
  await refused(pdf("/OpenAction << /S /Launch /F (cmd.exe) >>"), "u/cv.pdf", "active_content");
  await refused(pdf("/Names << /EmbeddedFiles 3 0 R >>"), "u/cv.pdf", "embedded");
  await refused(pdf("/Encrypt 5 0 R"), "u/cv.pdf", "encrypted");
  const hidden = await deflate("4 0 << /S /JavaScript /JS (app.alert(1)) >>");
  const objStm = concat(latin1("%PDF-1.7\n2 0 obj\n<< /Type /ObjStm /N 1 /First 4 /Filter /FlateDecode >>\nstream\n"), hidden, latin1("\nendstream\nendobj\n%%EOF"));
  await refused(objStm, "u/cv.pdf", "active_content");
  // Content Credentials (C2PA, added by Canva/Adobe/Microsoft) are fine; anything else attached is not.
  const c2pa = "/Names << /EmbeddedFiles << /Names [(Content Credentials) 4 0 R] >> >> >>\nendobj\n4 0 obj\n<< /Type /Filespec /F (Content Credentials) /AFRelationship /Data /EF << /F 5 0 R >> >>\nendobj\n5 0 obj\n<< /Type /EmbeddedFile /Subtype /application#2Fc2pa /Length 3 >>\nstream\nabc\nendstream\nendobj\n6 0 obj\n<<";
  await ok(pdf(c2pa), "u/cv.pdf");
  await refused(pdf(c2pa.replace("/AFRelationship /Data /EF << /F 5 0 R >>", "/EF << /F 5 0 R >> >> 7 0 obj << /Type /Filespec /F (run.exe) /EF << /F 8 0 R >>")), "u/cv.pdf", "embedded");
  // A normal "open on page 1" action is fine.
  await ok(pdf("/OpenAction [3 0 R /Fit]"), "u/cv.pdf");
});

test("RTF with embedded objects is refused", async () => {
  await refused(latin1("{\\rtf1 {\\object\\objemb {\\*\\objdata 0105000002}}}"), "u/cv.rtf", "embedded");
});

test("binary data named .txt is refused", async () => {
  await refused(Uint8Array.from([0x41, 0, 1, 2, 3, 0, 0x7f, 0x80, 0xff]), "u/cv.txt", "binary_text");
});

test("size limits", async () => {
  await refused(new Uint8Array(0), "u/cv.pdf", "empty");
  await refused(concat(latin1("%PDF-1.7\n"), new Uint8Array(10 * 1024 * 1024)), "u/cv.pdf", "too_big");
});

test("pictures: real images only", async () => {
  await ok(Uint8Array.from([0xff, 0xd8, 0xff, 0xe0, 0, 0x10]), "u/avatar.jpg", "image");
  await ok(Uint8Array.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0]), "u/logo.png", "image");
  await ok(latin1("RIFF\x10\x00\x00\x00WEBPVP8 "), "u/p.webp", "image");
  await ok(Uint8Array.from([0xff, 0xd8, 0xff, 0xe0]), "u/photo.png", "image"); // phone mislabels: still a picture
  await refused(latin1("<svg onload=alert(1)>"), "u/logo.svg", "not_image", "image");
  await refused(latin1("<html><script>"), "u/logo.jpg", "not_image", "image");
  await refused(pdf(""), "u/avatar.jpg", "not_image", "image");
});

test("buckets", () => {
  assert.equal(kindForBucket("cvs"), "cv");
  assert.equal(kindForBucket("avatars"), "image");
  assert.equal(kindForBucket("company-media"), "image");
  assert.equal(kindForBucket("downloads"), null);
});

test("zip listing", () => {
  assert.deepEqual(zipEntries(zip(DOCX)), ["[Content_Types].xml", "word/document.xml"]);
  assert.equal(zipEntries(enc("not a zip")), null);
});
