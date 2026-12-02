// reportPlays with a fake <audio> element, a fake clock and a mocked fetch: no network.
// The clock is passed in (not node:test mock.timers) so this runs on Node 18 too.
// Run: node --test clients/javascript/reportPlays.test.mjs
import { test } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { reportPlays, DEFAULT_BASE_URL } from "./way2quran.mjs";

/** setInterval/clearInterval/now on a clock that only moves on tick(ms). */
function fakeClock() {
  let now = 0;
  let nextId = 1;
  const timers = new Map();
  return {
    now: () => now,
    setInterval: (fn, ms) => { const id = nextId++; timers.set(id, { fn, ms, due: now + ms }); return id; },
    clearInterval: (id) => { timers.delete(id); },
    tick(ms) {
      const end = now + ms;
      for (;;) {
        const next = [...timers.entries()].filter(([, t]) => t.due <= end).sort((a, b) => a[1].due - b[1].due)[0];
        if (!next) break;
        const [, t] = next;
        now = t.due;
        t.due += t.ms;
        t.fn();
      }
      now = end;
    },
  };
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
const flush = () => new Promise((r) => setImmediate(r));

/** Enough of an HTMLAudioElement: events, paused and currentTime. */
class FakeAudio extends EventTarget {
  paused = true;
  currentTime = 0;
  emit(type) {
    if (type === "play" || type === "playing") this.paused = false;
    if (type === "pause" || type === "ended") this.paused = true;
    this.dispatchEvent(new Event(type));
  }
}

function beats() {
  const calls = [];
  const fetch = async (url, init) => {
    calls.push({ url, init, body: JSON.parse(init.body) });
    return new Response(null, { status: 204 });
  };
  fetch.calls = calls;
  return fetch;
}

const target = { reciterSlug: "mahmoud-khalil-al-hosary", recitationSlug: "hafs-an-asim", surah: 1 };

function setup(extra = {}) {
  const clock = fakeClock();
  const audio = new FakeAudio();
  const fetch = beats();
  const stop = reportPlays(audio, { apiKey: "k", ...target, fetch, clock, randomUUID, ...extra });
  return { audio, fetch, stop, clock };
}

test("reportPlays needs a key", () => {
  assert.throws(() => reportPlays(new FakeAudio(), { ...target }), /apiKey/);
});

test("one beat when playback starts, then one every 30 s while it plays", async () => {
  const { audio, fetch, stop, clock } = setup();
  audio.emit("play");
  await flush();
  assert.equal(fetch.calls.length, 1);
  const first = fetch.calls[0];
  assert.equal(first.url, `${DEFAULT_BASE_URL}/plays/heartbeat`);
  assert.equal(first.init.method, "POST");
  assert.equal(first.init.headers["X-API-Key"], "k");
  assert.match(first.body.sessionId, UUID);
  assert.deepEqual({ ...first.body, sessionId: "x" }, { sessionId: "x", ...target, positionSec: 0, playedSec: 0 });

  audio.currentTime = 30;
  clock.tick(30_000);
  await flush();
  audio.currentTime = 60;
  clock.tick(30_000);
  await flush();
  assert.equal(fetch.calls.length, 3);
  assert.deepEqual(fetch.calls.map((c) => c.body.playedSec), [0, 30, 60]);
  assert.deepEqual(fetch.calls.map((c) => c.body.positionSec), [0, 30, 60]);
  assert.equal(new Set(fetch.calls.map((c) => c.body.sessionId)).size, 1);
  stop();
});

test("pause and ended stop the beats", async () => {
  const { audio, fetch, stop, clock } = setup();
  audio.emit("play");
  audio.emit("pause");
  clock.tick(90_000);
  await flush();
  assert.equal(fetch.calls.length, 1);

  audio.emit("play"); // resume: same play, same sessionId
  clock.tick(30_000);
  audio.emit("ended");
  clock.tick(90_000);
  await flush();
  assert.equal(fetch.calls.length, 3);
  assert.equal(new Set(fetch.calls.map((c) => c.body.sessionId)).size, 1);
  assert.equal(fetch.calls[2].body.playedSec, 30); // the pause is not counted
  stop();
});

test("a new play after ended gets a new sessionId", async () => {
  const { audio, fetch, stop, clock } = setup();
  audio.emit("play");
  audio.emit("ended");
  audio.emit("play");
  await flush();
  assert.equal(fetch.calls.length, 2);
  assert.notEqual(fetch.calls[0].body.sessionId, fetch.calls[1].body.sessionId);
  assert.equal(fetch.calls[1].body.playedSec, 0);
  stop();
});

test("a 'playing' event right after 'play' does not double the beat", async () => {
  const { audio, fetch, stop, clock } = setup();
  audio.emit("play");
  audio.emit("playing");
  clock.tick(30_000);
  await flush();
  assert.equal(fetch.calls.length, 2);
  stop();
});

test("an element that is already playing is reported at once", async () => {
  const audio = new FakeAudio();
  audio.paused = false;
  const fetch = beats();
  const stop = reportPlays(audio, { apiKey: "k", ...target, fetch, clock: fakeClock(), randomUUID });
  await flush();
  assert.equal(fetch.calls.length, 1);
  stop();
});

test("stop() ends the beats and ignores later events", async () => {
  const { audio, fetch, stop, clock } = setup();
  audio.emit("play");
  stop();
  clock.tick(90_000);
  audio.emit("play");
  await flush();
  assert.equal(fetch.calls.length, 1);
});

test("a failed beat goes to onError and never throws; 401 stops reporting", async () => {
  const clock = fakeClock();
  const audio = new FakeAudio();
  const errors = [];
  let n = 0;
  const fetch = async () => {
    n++;
    return new Response(JSON.stringify({ status: "fail", message: "Invalid API key" }), { status: 401 });
  };
  const stop = reportPlays(audio, { apiKey: "bad", ...target, fetch, clock, randomUUID, onError: (e) => errors.push(e) });
  audio.emit("play");
  await flush();
  clock.tick(90_000);
  audio.emit("pause");
  audio.emit("play");
  await flush();
  assert.equal(n, 1);
  assert.equal(errors.length, 1);
  assert.equal(errors[0].status, 401);
  stop();
});
