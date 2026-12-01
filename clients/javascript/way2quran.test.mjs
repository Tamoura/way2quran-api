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
    const text = typeof body === "string" ? body : JSON.stringify(body);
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
