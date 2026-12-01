// Live tests against the production API. About 10 calls per run (the daily
// allowance is 1,000 calls per IP), so run them by hand, not on every save:
//   npm run test:live
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  allReciters,
  getAudio,
  getReciter,
  listReciters,
  listRecitations,
  listSurahs,
  Way2QuranError,
} from "./way2quran.mjs";

test("listReciters returns a page with pagination", async () => {   // 1 call
  const { data, pagination } = await listReciters({ pageSize: 3 });
  assert.equal(data.length, 3);
  assert.ok(pagination.totalItems > 3);
  for (const r of data) {
    assert.match(r.slug, /^[a-z0-9'()-]+$/);
    assert.ok(r.nameAr && r.nameEn && r.pageUrl.startsWith("https://way2quran.com/"));
  }
});

test("listReciters search finds Al-Hosary", async () => {        // 1 call
  const { data } = await listReciters({ q: "hosary", pageSize: 10 });
  assert.ok(data.some((r) => r.slug === "mahmoud-khalil-al-hosary"));
});

test("allReciters pages lazily (2 small pages only)", async () => { // 2 calls
  const seen = [];
  for await (const r of allReciters({ pageSize: 2 })) {
    seen.push(r.slug);
    if (seen.length === 3) break; // stop early: page 2 is fetched, page 3 is not
  }
  assert.equal(new Set(seen).size, 3);
});

test("listSurahs returns 114 in order", async () => {              // 1 call
  const surahs = await listSurahs();
  assert.equal(surahs.length, 114);
  assert.deepEqual(surahs.map((s) => s.number), Array.from({ length: 114 }, (_, i) => i + 1));
});

test("listRecitations includes Hafs an Asim", async () => {          // 1 call
  const recs = await listRecitations();
  assert.ok(recs.some((r) => r.slug === "hafs-an-asim"));
});

test("reciter detail -> audio with the recording's style -> credit", async () => { // 2 calls
  const reciter = await getReciter("abdul-basit-abdul-samad");
  const rec = reciter.recitations.find((r) => r.surahs.includes(1));
  assert.ok(rec, "a recording with Al-Fatihah");
  const audio = await getAudio(reciter.slug, rec.slug, 1, { style: rec.style });
  assert.ok(audio.url.startsWith("https://media.way2quran.com/"));
  assert.equal(audio.style, rec.style);
  assert.ok(audio.credit.text.length > 0);
  assert.ok(audio.credit.url.startsWith("https://way2quran.com/"));
});

test("a bad surah is a 400 Way2QuranError with a requestId", async () => { // 1 call
  await assert.rejects(getAudio("abdul-basit-abdul-samad", "hafs-an-asim", 115), (err) => {
    assert.ok(err instanceof Way2QuranError);
    assert.equal(err.status, 400);
    assert.ok(err.requestId);
    return true;
  });
});

test("an unknown reciter is a 404", async () => {                  // 1 call
  await assert.rejects(getReciter("no-such-reciter-example"), (err) => err.status === 404);
});
