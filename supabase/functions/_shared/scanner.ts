// Optional virus scanner (B4, Q2: "checks now, scanner later").
//
// Off until SCANNER_URL is set. Then every upload that passed the strict
// checks is also sent to our own ClamAV service (tools/clamav-scanner), which
// answers { clean: boolean, signature?: string }. Files never leave our own
// servers, so no other company sees a CV.
//
// SCANNER_REQUIRED=true makes a scanner outage block uploads (fail closed);
// by default an outage lets files through on the strict checks alone and logs it.

export type ScanResult =
  | { status: "off" }
  | { status: "clean"; engine: string }
  | { status: "infected"; signature: string }
  | { status: "unavailable"; error: string };

export async function scan(bytes: Uint8Array, name: string, fetchFn: typeof fetch = fetch): Promise<ScanResult> {
  const url = Deno.env.get("SCANNER_URL");
  if (!url) return { status: "off" };
  try {
    const res = await fetchFn(`${url.replace(/\/$/, "")}/scan`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${Deno.env.get("SCANNER_TOKEN") ?? ""}`,
        "Content-Type": "application/octet-stream",
        "X-File-Name": encodeURIComponent(name.split("/").pop() ?? "file"),
      },
      body: bytes,
      signal: AbortSignal.timeout(30_000),
    });
    if (!res.ok) return { status: "unavailable", error: `scanner answered ${res.status}` };
    const body = await res.json() as { clean?: boolean; signature?: string; engine?: string };
    if (body.clean === true) return { status: "clean", engine: body.engine ?? "clamav" };
    if (body.clean === false) return { status: "infected", signature: body.signature ?? "unknown" };
    return { status: "unavailable", error: "scanner gave no verdict" };
  } catch (e) {
    return { status: "unavailable", error: e instanceof Error ? e.message : String(e) };
  }
}

export function scannerRequired(): boolean {
  return Deno.env.get("SCANNER_REQUIRED") === "true";
}
