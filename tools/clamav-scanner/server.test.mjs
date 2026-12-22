// Run: node --test tools/clamav-scanner/server.test.mjs (a fake clamd stands in for ClamAV).
import { test } from "node:test";
import assert from "node:assert/strict";
import net from "node:net";
import { createServer, parseReply } from "./server.mjs";

const EICAR = "X5O!P%@AP[4\\PZX54(P^)7CC)7}$EICAR-STANDARD-ANTIVIRUS-TEST-FILE!$H+H*";
const TOKEN = "t".repeat(32);

/** Speaks enough of clamd's protocol: PING, VERSION, INSTREAM (flags EICAR). */
function fakeClamd() {
  return new Promise((resolve) => {
    const srv = net.createServer((s) => {
      let buf = Buffer.alloc(0);
      s.on("data", (d) => {
        buf = Buffer.concat([buf, d]);
        const text = buf.toString("latin1");
        if (text.startsWith("zPING\0")) return s.end("PONG\0");
        if (text.startsWith("zVERSION\0")) return s.end("ClamAV 1.4.1/fake\0");
        if (text.startsWith("zINSTREAM\0")) {
          let p = 10;
          const data = [];
          while (p + 4 <= buf.length) {
            const len = buf.readUInt32BE(p);
            if (len === 0) {
              const file = Buffer.concat(data).toString("latin1");
              return s.end(file.includes("EICAR-STANDARD-ANTIVIRUS-TEST-FILE") ? "stream: Eicar-Test-Signature FOUND\0" : "stream: OK\0");
            }
            if (p + 4 + len > buf.length) return;
            data.push(buf.subarray(p + 4, p + 4 + len));
            p += 4 + len;
          }
        }
      });
    });
    srv.listen(0, () => resolve(srv));
  });
}

async function withServer(fn) {
  const clamd = await fakeClamd();
  const app = createServer({ token: TOKEN, clamd: { host: "127.0.0.1", port: clamd.address().port } });
  await new Promise((r) => app.listen(0, r));
  const base = `http://127.0.0.1:${app.address().port}`;
  try {
    await fn(base);
  } finally {
    app.close();
    clamd.close();
  }
}

const scan = (base, body, token = TOKEN) =>
  fetch(`${base}/scan`, { method: "POST", headers: { Authorization: `Bearer ${token}` }, body });

test("clean file, infected file, wrong token, health", async () => {
  await withServer(async (base) => {
    let r = await scan(base, Buffer.alloc(200_000, 65));
    assert.equal(r.status, 200);
    assert.deepEqual(await r.json(), { clean: true, engine: "ClamAV 1.4.1/fake" });
    r = await scan(base, EICAR);
    assert.deepEqual(await r.json(), { clean: false, signature: "Eicar-Test-Signature", engine: "ClamAV 1.4.1/fake" });
    r = await scan(base, "x", "wrong".repeat(8));
    assert.equal(r.status, 401);
    r = await fetch(`${base}/health`);
    assert.equal(r.status, 200);
  });
});

test("clamd replies", () => {
  assert.deepEqual(parseReply("stream: OK"), { clean: true });
  assert.deepEqual(parseReply("stream: Win.Test.EICAR_HDB-1 FOUND"), { clean: false, signature: "Win.Test.EICAR_HDB-1" });
  assert.throws(() => parseReply("INSTREAM size limit exceeded. ERROR"));
});

test("a weak or missing token refuses to start", () => {
  assert.throws(() => createServer({ token: "short" }));
});
