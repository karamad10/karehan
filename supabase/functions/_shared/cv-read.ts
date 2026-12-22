// Reading a CV file into Claude content blocks, shared by CV Match (which
// ranks jobs against it) and CV import (which fills in the profile from it).
import JSZip from "https://esm.sh/jszip@3.10.1";
import { untrusted } from "./ai-guard.ts";

export class UnsupportedFormat extends Error {}

function base64(bytes: Uint8Array): string {
  let s = "";
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(s);
}

function xmlText(xml: string, paragraphClose: RegExp): string {
  return xml
    // Tabs and line breaks are elements, not characters: stripped with the
    // other tags they glued "Dubai<tab>2019 – 2023" into "Dubai2019 – 2023".
    .replace(/<w:tab\/>|<text:tab\/>/g, "\t")
    .replace(/<w:br\/>|<text:line-break\/>/g, "\n")
    .replace(/<\/w:tc>/g, "\t")
    .replace(paragraphClose, "\n")
    .replace(/<[^>]+>/g, "")
    .replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&apos;/g, "'")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

/** The CV as Claude content: a PDF goes in whole; Word, ODT, RTF and text go in as text. */
export async function cvContent(bytes: Uint8Array, ext: string, prompt = "Read this CV and fill in the fields."): Promise<unknown[]> {
  const ask = { type: "text", text: prompt };
  if (ext === "pdf") {
    return [{ type: "document", source: { type: "base64", media_type: "application/pdf", data: base64(bytes) } }, ask];
  }
  let text = "";
  if (ext === "docx" || ext === "odt") {
    const zip = await JSZip.loadAsync(bytes);
    const xml = await zip.file(ext === "docx" ? "word/document.xml" : "content.xml")?.async("string");
    if (!xml) throw new UnsupportedFormat("unreadable");
    const close = ext === "docx" ? /<\/w:p>/g : /<\/text:(p|h)>/g;
    // Many CV templates put the name, phone and email in the page header,
    // which lives in its own part of the file and was never read.
    const headerParts = ext === "docx"
      ? Object.keys(zip.files).filter((name) => /^word\/header\d*\.xml$/.test(name)).sort()
      : [];
    const headers = await Promise.all(headerParts.map((name) => zip.file(name)!.async("string")));
    text = [...headers.map((h) => xmlText(h, close)), xmlText(xml, close)].filter(Boolean).join("\n\n");
  } else if (ext === "txt") {
    text = new TextDecoder().decode(bytes);
  } else if (ext === "rtf") {
    text = new TextDecoder().decode(bytes)
      .replace(/\\par[d]?/g, "\n")
      .replace(/\{\\\*[^{}]*\}/g, "")
      .replace(/\\'[0-9a-f]{2}/gi, "")
      .replace(/\\[a-z]+-?\d* ?/gi, "")
      .replace(/[{}]/g, "");
  } else {
    // The old binary .doc format: nothing here can read it reliably.
    throw new UnsupportedFormat(ext);
  }
  text = text.trim().slice(0, 60_000);
  if (text.length < 40) throw new UnsupportedFormat("empty");
  return [{ type: "text", text: `CV:\n\n${untrusted("cv", text)}` }, ask];
}

