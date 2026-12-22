// TalentSouq virus-scan service (B4, "scanner later"). A small HTTP front for
// ClamAV's clamd, run next to it (see docker-compose.yml). Files are scanned
// in memory and never stored. The Edge Functions call it when SCANNER_URL is set.
//
//   POST /scan   body = the file, Authorization: Bearer $SCANNER_TOKEN
//                → 200 { clean: true, engine } | { clean: false, signature, engine }
//   GET  /health → 200 "ok" when clamd answers
import http from "node:http";
import net from "node:net";

const MAX_BYTES = 12 * 1024 * 1024;

/** Sends bytes to clamd with INSTREAM and returns its one-line answer. */
export function clamdScan(bytes, { host = "127.0.0.1", port = 3310, timeoutMs = 60_000 } = {}) {
  return new Promise((resolve, reject) => {
    const socket = net.createConnection({ host, port });
    const chunks = [];
    socket.setTimeout(timeoutMs, () => socket.destroy(new Error("clamd timed out")));
    socket.on("error", reject);
    socket.on("data", (d) => chunks.push(d));
    socket.on("end", () => resolve(Buffer.concat(chunks).toString("utf8").replace(/\0/g, "").trim()));
    socket.on("connect", () => {
      socket.write("zINSTREAM\0");
      for (let i = 0; i < bytes.length; i += 64 * 1024) {
        const part = bytes.subarray(i, i + 64 * 1024);
        const len = Buffer.alloc(4);
        len.writeUInt32BE(part.length);
        socket.write(len);
        socket.write(part);
      }
      socket.write(Buffer.alloc(4)); // zero length: end of file
    });
  });
}

/** "stream: OK" → clean; "stream: Eicar-Test-Signature FOUND" → infected. Anything else is an error. */
export function parseReply(reply) {
  if (/^stream: OK$/.test(reply)) return { clean: true };
  const found = /^stream: (.+) FOUND$/.exec(reply);
  if (found) return { clean: false, signature: found[1] };
  throw new Error(`clamd: ${reply || "no answer"}`);
}

export function clamdCommand(cmd, opts = {}) {
  const { host = "127.0.0.1", port = 3310 } = opts;
  return new Promise((resolve, reject) => {
    const socket = net.createConnection({ host, port });
    const chunks = [];
    socket.setTimeout(10_000, () => socket.destroy(new Error("clamd timed out")));
    socket.on("error", reject);
    socket.on("data", (d) => chunks.push(d));
    socket.on("end", () => resolve(Buffer.concat(chunks).toString("utf8").replace(/\0/g, "").trim()));
    socket.on("connect", () => socket.write(`z${cmd}\0`));
  });
}

function safeEqual(a, b) {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

export function createServer({ token, clamd = {} }) {
  if (!token || token.length < 24) throw new Error("SCANNER_TOKEN must be set (24+ characters)");
  return http.createServer(async (req, res) => {
    const send = (status, body) => {
      res.writeHead(status, { "Content-Type": "application/json" });
      res.end(JSON.stringify(body));
    };
    try {
      if (req.method === "GET" && req.url === "/health") {
        const pong = await clamdCommand("PING", clamd);
        return pong === "PONG" ? send(200, { ok: true }) : send(503, { ok: false });
      }
      if (req.method !== "POST" || req.url !== "/scan") return send(404, { error: "not found" });
      if (!safeEqual(req.headers.authorization ?? "", `Bearer ${token}`)) return send(401, { error: "unauthorized" });
      const parts = [];
      let size = 0;
      for await (const chunk of req) {
        size += chunk.length;
        if (size > MAX_BYTES) return send(413, { error: "too big" });
        parts.push(chunk);
      }
      const verdict = parseReply(await clamdScan(Buffer.concat(parts), clamd));
      const version = await clamdCommand("VERSION", clamd).catch(() => "ClamAV");
      return send(200, { ...verdict, engine: version });
    } catch (e) {
      console.error(e);
      return send(503, { error: "scanner unavailable" });
    }
  });
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const server = createServer({
    token: process.env.SCANNER_TOKEN,
    clamd: { host: process.env.CLAMD_HOST ?? "clamav", port: Number(process.env.CLAMD_PORT ?? 3310) },
  });
  server.listen(Number(process.env.PORT ?? 8080), () => console.log("scanner listening"));
}
