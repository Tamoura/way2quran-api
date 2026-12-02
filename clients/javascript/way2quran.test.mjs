// Unit tests with a mocked fetch: no network. Run: node --test clients/javascript/way2quran.test.mjs
import { test } from "node:test";
import assert from "node:assert/strict";
import { createClient, Way2QuranError, DEFAULT_BASE_URL } from "./way2quran.mjs";

/** A fake fetch that answers from a list of [status, body, headers] and records the URLs. */
function mockFetch(answers) {
  const calls = [];
  const fn = async (url, init) => {
    calls.push({ url, init });
    const [status, body, headers = {}] = answers.shift() ?? [500, { status: "error", message: "no more answers" }];
    const text = status === 204 ? null : typeof body === "string" ? body : JSON.stringify(body);
    return new Response(text, { status, headers: { "content-type": "application/json", ...headers } });
  };
  fn.calls = calls;
  return fn;
}

const ok = (data, extra = {}) => [200, { status: "success", data, ...extra }];

test("listReciters builds the query and returns data + pagination", async () => {
  const pagination = { currentPage: 2, pageSize: 5, totalItems: 12, totalPages: 3 };
  const fetch = mockFetch([ok([{ slug: "a" }], { pagination })]);
  const c = createClient({ fetch });
  const res = await c.listReciters({ page: 2, pageSize: 5, q: "حصري" });
  assert.deepEqual(res, { data: [{ slug: "a" }], pagination });
  const u = new URL(fetch.calls[0].url);
  assert.equal(u.origin + u.pathname, `${DEFAULT_BASE_URL}/reciters`);
  assert.equal(u.searchParams.get("page"), "2");
  assert.equal(u.searchParams.get("pageSize"), "5");
  assert.equal(u.searchParams.get("q"), "حصري");
});

test("listReciters with no params sends no query string", async () => {
  const fetch = mockFetch([ok([], { pagination: { currentPage: 1, pageSize: 20, totalItems: 0, totalPages: 0 } })]);
  await createClient({ fetch }).listReciters();
  assert.equal(fetch.calls[0].url, `${DEFAULT_BASE_URL}/reciters`);
});

test("allReciters walks every page and stops at totalPages", async () => {
  const p = (n) => ({ currentPage: n, pageSize: 2, totalItems: 5, totalPages: 3 });
  const fetch = mockFetch([
    ok([{ slug: "a" }, { slug: "b" }], { pagination: p(1) }),
    ok([{ slug: "c" }, { slug: "d" }], { pagination: p(2) }),
    ok([{ slug: "e" }], { pagination: p(3) }),
  ]);
  const slugs = [];
  for await (const r of createClient({ fetch }).allReciters({ pageSize: 2 })) slugs.push(r.slug);
  assert.deepEqual(slugs, ["a", "b", "c", "d", "e"]);
  assert.equal(fetch.calls.length, 3);
  assert.equal(new URL(fetch.calls[2].url).searchParams.get("page"), "3");
});

test("allReciters makes one call when there are no results", async () => {
  const fetch = mockFetch([ok([], { pagination: { currentPage: 1, pageSize: 100, totalItems: 0, totalPages: 0 } })]);
  const all = [];
  for await (const r of createClient({ fetch }).allReciters({ q: "zzz" })) all.push(r);
  assert.equal(all.length, 0);
  assert.equal(fetch.calls.length, 1);
});

test("getReciter, listRecitations and listSurahs return data", async () => {
  const fetch = mockFetch([ok({ slug: "x", recitations: [] }), ok([{ slug: "hafs-an-asim" }]), ok([{ number: 1 }])]);
  const c = createClient({ fetch });
  assert.deepEqual(await c.getReciter("x"), { slug: "x", recitations: [] });
  assert.deepEqual(await c.listRecitations(), [{ slug: "hafs-an-asim" }]);
  assert.deepEqual(await c.listSurahs(), [{ number: 1 }]);
  assert.deepEqual(
    fetch.calls.map((c) => c.url.replace(DEFAULT_BASE_URL, "")),
    ["/reciters/x", "/recitations", "/surahs"],
  );
});

test("getAudio: style omitted, named, and null -> none", async () => {
  const audio = { url: "https://media.way2quran.com/a.mp3", style: null, timingsUrl: null, credit: { text: "t", url: "u" } };
  const fetch = mockFetch([ok(audio), ok(audio), ok(audio)]);
  const c = createClient({ fetch });
  assert.deepEqual(await c.getAudio("r", "hafs-an-asim", 1), audio);
  await c.getAudio("r", "hafs-an-asim", 2, { style: "mujawwad" });
  await c.getAudio("r", "hafs-an-asim", 3, { style: null });
  const paths = fetch.calls.map((x) => x.url.replace(DEFAULT_BASE_URL, ""));
  assert.deepEqual(paths, ["/audio/r/hafs-an-asim/1", "/audio/r/hafs-an-asim/2?style=mujawwad", "/audio/r/hafs-an-asim/3?style=none"]);
});

test("path segments are URL-encoded", async () => {
  const fetch = mockFetch([ok({})]);
  await createClient({ fetch }).getReciter("a/b c");
  assert.equal(fetch.calls[0].url, `${DEFAULT_BASE_URL}/reciters/a%2Fb%20c`);
});

test("an API error becomes Way2QuranError with status, message and requestId", async () => {
  const fetch = mockFetch([[400, { status: "fail", requestId: "req-1", message: "surah must be an integer from 1 to 114" }]]);
  await assert.rejects(createClient({ fetch }).getAudio("r", "s", 115), (err) => {
    assert.ok(err instanceof Way2QuranError);
    assert.equal(err.status, 400);
    assert.equal(err.message, "surah must be an integer from 1 to 114");
    assert.equal(err.requestId, "req-1");
    return true;
  });
});

test("429 carries retryAfter from RateLimit-Reset", async () => {
  const fetch = mockFetch([[429, { status: "fail", message: "Too many requests" }, { "RateLimit-Reset": "3600", "X-Request-Id": "hdr-id" }]]);
  await assert.rejects(createClient({ fetch }).listSurahs(), (err) => {
    assert.equal(err.status, 429);
    assert.equal(err.retryAfter, 3600);
    assert.equal(err.requestId, "hdr-id"); // falls back to the header
    return true;
  });
});

test("a non-JSON answer still throws a typed error", async () => {
  const fetch = mockFetch([[502, "<html>Bad gateway</html>"]]);
  await assert.rejects(createClient({ fetch }).listSurahs(), (err) => {
    assert.ok(err instanceof Way2QuranError);
    assert.equal(err.status, 502);
    assert.match(err.message, /HTTP 502/);
    return true;
  });
});

test("a network failure throws Way2QuranError with status 0", async () => {
  const fetch = async () => { throw new TypeError("fetch failed"); };
  await assert.rejects(createClient({ fetch }).listSurahs(), (err) => {
    assert.ok(err instanceof Way2QuranError);
    assert.equal(err.status, 0);
    return true;
  });
});

test("baseUrl and extra headers are honoured", async () => {
  const fetch = mockFetch([ok([])]);
  await createClient({ fetch, baseUrl: "https://example.test/v1/", headers: { "X-Extra": "1" } }).listSurahs();
  assert.equal(fetch.calls[0].url, "https://example.test/v1/surahs");
  assert.equal(fetch.calls[0].init.headers["X-Extra"], "1");
});

// ---- API keys -------------------------------------------------------------

test("apiKey is sent as X-API-Key, never in the URL", async () => {
  const fetch = mockFetch([ok([])]);
  await createClient({ fetch, apiKey: "w2q_test_key" }).listSurahs();
  assert.equal(fetch.calls[0].init.headers["X-API-Key"], "w2q_test_key");
  assert.doesNotMatch(fetch.calls[0].url, /w2q_test_key/);
});

test("without apiKey no X-API-Key header is sent", async () => {
  const fetch = mockFetch([ok([])]);
  await createClient({ fetch }).listSurahs();
  assert.equal("X-API-Key" in fetch.calls[0].init.headers, false);
});

test("a wrong or revoked key: 401 becomes Way2QuranError", async () => {
  const fetch = mockFetch([[401, { status: "fail", requestId: "r-401", message: "Invalid API key" }]]);
  await assert.rejects(createClient({ fetch, apiKey: "bad" }).listSurahs(), (err) => {
    assert.ok(err instanceof Way2QuranError);
    assert.equal(err.status, 401);
    assert.equal(err.message, "Invalid API key");
    return true;
  });
});

// ---- Case-insensitive slugs: the client follows the 301 ----------------------

test("a 301 to the lowercase slug is followed (real fetch, local server)", async () => {
  const { createServer } = await import("node:http");
  const seen = [];
  const server = createServer((req, res) => {
    seen.push(req.url);
    if (/[A-Z]/.test(req.url.split("?")[0])) {
      const [path, qs] = req.url.split("?");
      res.writeHead(301, { Location: path.toLowerCase() + (qs ? `?${qs}` : ""), "Cache-Control": "public, max-age=600" });
      return res.end();
    }
    res.writeHead(200, { "content-type": "application/json" });
    res.end(JSON.stringify({ status: "success", data: { url: "https://media.way2quran.com/x.mp3" } }));
  });
  await new Promise((r) => server.listen(0, "127.0.0.1", r));
  try {
    const { port } = server.address();
    const c = createClient({ baseUrl: `http://127.0.0.1:${port}/api/public/v1` });
    const data = await c.getAudio("Mahmoud-Khalil-Al-Hosary", "Hafs-An-Asim", 112, { style: "mujawwad" });
    assert.deepEqual(data, { url: "https://media.way2quran.com/x.mp3" });
    assert.deepEqual(seen, [
      "/api/public/v1/audio/Mahmoud-Khalil-Al-Hosary/Hafs-An-Asim/112?style=mujawwad",
      "/api/public/v1/audio/mahmoud-khalil-al-hosary/hafs-an-asim/112?style=mujawwad",
    ]);
  } finally {
    server.close();
  }
});

// ---- Play heartbeat -------------------------------------------------------

const beatBody = { sessionId: "6f1c2a9e-3b7d-4c51-9a0e-1d2b3c4d5e6f", reciterSlug: "r", recitationSlug: "hafs-an-asim", surah: 1, positionSec: 30, playedSec: 30 };

test("playHeartbeat POSTs JSON with the key and resolves on 204", async () => {
  const fetch = mockFetch([[204, ""]]);
  const res = await createClient({ fetch, apiKey: "k" }).playHeartbeat(beatBody);
  assert.equal(res, undefined);
  const { url, init } = fetch.calls[0];
  assert.equal(url, `${DEFAULT_BASE_URL}/plays/heartbeat`);
  assert.equal(init.method, "POST");
  assert.equal(init.headers["X-API-Key"], "k");
  assert.equal(init.headers["Content-Type"], "application/json");
  assert.deepEqual(JSON.parse(init.body), beatBody);
});

test("playHeartbeat without a key fails before any call", async () => {
  const fetch = mockFetch([]);
  await assert.rejects(createClient({ fetch }).playHeartbeat(beatBody), (err) => {
    assert.ok(err instanceof Way2QuranError);
    assert.equal(err.status, 401);
    return true;
  });
  assert.equal(fetch.calls.length, 0);
});

test("playHeartbeat: 429 from the server becomes Way2QuranError", async () => {
  const fetch = mockFetch([[429, { status: "fail", message: "More than 600 play heartbeats a minute for this key" }]]);
  await assert.rejects(createClient({ fetch, apiKey: "k" }).playHeartbeat(beatBody), (err) => {
    assert.equal(err.status, 429);
    assert.match(err.message, /600/);
    return true;
  });
});
