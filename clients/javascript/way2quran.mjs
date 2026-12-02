// way2quran.mjs: a tiny, dependency-free client for the Way2Quran public read API (v1).
// Works in browsers and in Node 18+ (anything with a global fetch).
// Spec: https://way2quran.com/api/public/v1/openapi.json
// Terms: https://way2quran.com/en/api-terms. Show `credit` wherever you play audio.
// An API key is optional for reading; it is required to report plays (reportPlays).

export const DEFAULT_BASE_URL = "https://way2quran.com/api/public/v1";

/**
 * @typedef {Object} Reciter
 * @property {string} slug
 * @property {string} nameAr
 * @property {string} nameEn
 * @property {string|null} photoUrl
 * @property {string|null} countryCode  ISO 3166-1 alpha-2
 * @property {string} pageUrl           The reciter's page on way2quran.com
 */

/**
 * @typedef {Object} Recording
 * @property {string} slug        Recitation slug, e.g. "hafs-an-asim"
 * @property {string} nameAr
 * @property {string} nameEn
 * @property {string|null} style  e.g. "mujawwad"; null when the recording has no style
 * @property {number[]} surahs    Surah numbers that have whole-surah audio
 */

/** @typedef {Reciter & { recitations: Recording[] }} ReciterDetail */

/**
 * @typedef {Object} Recitation
 * @property {string} slug
 * @property {string} nameAr
 * @property {string} nameEn
 * @property {"qiraa"|"riwaya"|"tariq"|"jam"} type
 */

/**
 * @typedef {Object} Surah
 * @property {number} number
 * @property {string} slug
 * @property {string} nameAr
 * @property {string} nameEn
 * @property {number} verseCount
 * @property {number} page  First Madinah mushaf page
 */

/**
 * @typedef {Object} Audio
 * @property {string} url                Stream or link it from media.way2quran.com only
 * @property {string|null} style         Style of the recording served
 * @property {string|null} timingsUrl    Per-ayah timings; null for now
 * @property {{text: string, url: string}} credit  Show this, linked, wherever you play the audio
 */

/**
 * @typedef {Object} Pagination
 * @property {number} currentPage
 * @property {number} pageSize
 * @property {number} totalItems
 * @property {number} totalPages
 */

/** Thrown for every failed call: API errors, non-JSON answers and network failures. */
export class Way2QuranError extends Error {
  /**
   * @param {string} message
   * @param {{status: number, requestId?: string|null, retryAfter?: number|null}} info
   *   status is the HTTP status (0 for a network failure). retryAfter is the
   *   RateLimit-Reset value in seconds, when the server sent one.
   */
  constructor(message, { status, requestId = null, retryAfter = null }) {
    super(message);
    this.name = "Way2QuranError";
    /** @type {number} */ this.status = status;
    /** @type {string|null} */ this.requestId = requestId;
    /** @type {number|null} */ this.retryAfter = retryAfter;
  }
}

/**
 * @typedef {Object} PlayHeartbeat
 * @property {string} sessionId       A new UUID for each play, kept for all its beats
 * @property {string} reciterSlug
 * @property {string} recitationSlug
 * @property {number} surah           1 to 114
 * @property {number} [positionSec]   Where playback is in the track
 * @property {number} [playedSec]     Seconds actually played so far in this play
 */

/**
 * Create a client. Every option is optional.
 * `apiKey` is sent in the X-API-Key header (never in the URL): your key's own
 * daily allowance instead of the keyless 1,000 calls a day per IP. A wrong or
 * revoked key answers 401 on every call; there is no fallback to keyless use.
 * Redirects are followed (fetch's default), so a slug with capitals, which the
 * API answers with a 301 to the lowercase URL, still works.
 * @param {{baseUrl?: string, fetch?: typeof fetch, headers?: Record<string,string>, apiKey?: string}} [options]
 */
export function createClient(options = {}) {
  const baseUrl = (options.baseUrl ?? DEFAULT_BASE_URL).replace(/\/+$/, "");
  const fetchImpl = options.fetch ?? globalThis.fetch;
  const apiKey = options.apiKey || null;
  const headers = {
    Accept: "application/json",
    ...(options.headers ?? {}),
    ...(apiKey ? { "X-API-Key": apiKey } : {}),
  };
  if (typeof fetchImpl !== "function") {
    throw new Error("No fetch available: use Node 18+ or pass options.fetch");
  }

  /** @returns {Promise<any>} the full success envelope, or undefined for 204 */
  async function call(path, query = {}, init = {}) {
    const qs = new URLSearchParams();
    for (const [k, v] of Object.entries(query)) {
      if (v !== undefined && v !== null && v !== "") qs.set(k, String(v));
    }
    const search = qs.toString();
    const url = baseUrl + path + (search ? `?${search}` : "");

    let res;
    try {
      res = await fetchImpl(url, { ...init, headers: { ...headers, ...(init.headers ?? {}) } });
    } catch (err) {
      throw new Way2QuranError(`Network error: ${err?.message ?? err}`, { status: 0 });
    }

    const resetHeader = res.headers.get("RateLimit-Reset");
    const retryAfter = resetHeader !== null && Number.isFinite(Number(resetHeader)) ? Number(resetHeader) : null;
    const headerId = res.headers.get("X-Request-Id");
    if (res.status === 204) return undefined;

    let body = null;
    try {
      body = await res.json();
    } catch {
      // Not JSON: a proxy or gateway page. Fall through with body = null.
    }

    if (res.ok && body && body.status === "success") return body;

    const message =
      body && typeof body.message === "string"
        ? body.message
        : `Unexpected answer (HTTP ${res.status})`;
    throw new Way2QuranError(message, {
      status: res.ok ? 502 : res.status,
      requestId: body?.requestId ?? headerId ?? null,
      retryAfter,
    });
  }

  const seg = (s) => encodeURIComponent(String(s));

  return {
    /**
     * One page of reciters, in the order the site shows them.
     * @param {{page?: number, pageSize?: number, q?: string}} [params]
     * @returns {Promise<{data: Reciter[], pagination: Pagination}>}
     */
    async listReciters({ page, pageSize, q } = {}) {
      const body = await call("/reciters", { page, pageSize, q });
      return { data: body.data, pagination: body.pagination };
    },

    /**
     * Every reciter, fetched page by page (100 per call by default).
     * @param {{pageSize?: number, q?: string}} [params]
     * @returns {AsyncGenerator<Reciter>}
     */
    async *allReciters({ pageSize = 100, q } = {}) {
      for (let page = 1; ; page++) {
        const { data, pagination } = await this.listReciters({ page, pageSize, q });
        yield* data;
        if (data.length === 0 || page >= pagination.totalPages) return;
      }
    },

    /**
     * One reciter with each recording and its surahs.
     * @param {string} slug
     * @returns {Promise<ReciterDetail>}
     */
    async getReciter(slug) {
      return (await call(`/reciters/${seg(slug)}`)).data;
    },

    /** @returns {Promise<Recitation[]>} */
    async listRecitations() {
      return (await call("/recitations")).data;
    },

    /** @returns {Promise<Surah[]>} all 114 surahs in order */
    async listSurahs() {
      return (await call("/surahs")).data;
    },

    /**
     * Audio link and credit for one surah.
     * `style`: a recording's style from getReciter(). Pass null or "none" for the
     * recording without a style; leave it out for the first recording that has the surah.
     * @param {string} reciterSlug
     * @param {string} recitationSlug
     * @param {number} surah 1 to 114
     * @param {{style?: string|null}} [options]
     * @returns {Promise<Audio>}
     */
    async getAudio(reciterSlug, recitationSlug, surah, { style } = {}) {
      const query = style === undefined ? {} : { style: style === null ? "none" : style };
      return (await call(`/audio/${seg(reciterSlug)}/${seg(recitationSlug)}/${seg(surah)}`, query)).data;
    },

    /**
     * Report one heartbeat of a real play (needs apiKey). Send one every 30 s
     * while the audio plays; reportPlays() does it for an <audio> element.
     * Resolves with nothing (HTTP 204). Limits per key: 600 beats a minute and
     * 1,000 plays at the same time (429 past either).
     * @param {PlayHeartbeat} beat
     * @returns {Promise<void>}
     */
    async playHeartbeat(beat) {
      if (!apiKey) {
        throw new Way2QuranError("An API key (X-API-Key) is required to report plays", { status: 401 });
      }
      await call("/plays/heartbeat", {}, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(beat),
        keepalive: true,
      });
    },
  };
}

/** How often a play is reported while it plays. */
export const HEARTBEAT_INTERVAL_MS = 30_000;

/**
 * Report plays of an <audio> (or <video>) element to Way2Quran, so listeners in
 * your app count on Way2Quran. Needs an API key.
 *
 * - One beat when playback starts or resumes, then one every 30 s while it plays.
 * - Nothing is sent while paused, after the track ends, or after stop().
 * - A play gets a new sessionId (crypto.randomUUID) when it starts, and again
 *   after the track ends or the element loads a new source. Pause and resume
 *   keep the same play; playedSec counts only the time it actually played.
 * - Failures never throw: they go to onError. A 401 (wrong or revoked key)
 *   stops reporting for good.
 *
 * Call it again (after stop()) when you play another reciter, recitation or surah.
 *
 * @param {EventTarget & {paused: boolean, currentTime: number}} audio
 * @param {{apiKey: string, reciterSlug: string, recitationSlug: string, surah: number,
 *   baseUrl?: string, fetch?: typeof fetch, onError?: (err: Way2QuranError) => void,
 *   randomUUID?: () => string,
 *   clock?: {now: () => number, setInterval: typeof setInterval, clearInterval: typeof clearInterval}}} options
 *   `randomUUID` and `clock` are for tests and old runtimes; leave them out.
 * @returns {() => void} stop: removes the listeners and ends the beats
 */
export function reportPlays(audio, options) {
  const { apiKey, reciterSlug, recitationSlug, surah, onError = () => {} } = options ?? {};
  if (!apiKey) throw new Error("reportPlays needs an apiKey: reporting plays requires an API key");
  const client = createClient({ apiKey, baseUrl: options.baseUrl, fetch: options.fetch });
  const clock = options.clock ?? {
    now: () => Date.now(),
    setInterval: (fn, ms) => globalThis.setInterval(fn, ms),
    clearInterval: (id) => globalThis.clearInterval(id),
  };
  const newId = options.randomUUID ?? (() => globalThis.crypto.randomUUID());

  let sessionId = null; // the current play, null until playback starts
  let playedMs = 0;     // time played in this play, before the current stretch
  let since = null;     // when the current stretch of playing began (null = not playing)
  let timer = null;
  let stopped = false;

  const playedSec = () => Math.round((playedMs + (since === null ? 0 : clock.now() - since)) / 1000);

  function beat() {
    client
      .playHeartbeat({
        sessionId,
        reciterSlug,
        recitationSlug,
        surah,
        positionSec: Math.max(0, Math.round(Number(audio.currentTime) || 0)),
        playedSec: playedSec(),
      })
      .catch((err) => {
        if (err?.status === 401) stop();
        onError(err);
      });
  }

  function onPlay() {
    if (stopped || since !== null) return; // already playing: "playing" after "play"
    if (sessionId === null) {
      sessionId = newId();
      playedMs = 0;
    }
    since = clock.now();
    beat();
    timer = clock.setInterval(beat, HEARTBEAT_INTERVAL_MS);
  }

  function pause() {
    if (timer !== null) clock.clearInterval(timer);
    timer = null;
    if (since !== null) playedMs += clock.now() - since;
    since = null;
  }

  function endPlay() {
    pause();
    sessionId = null; // the next play is a new one
  }

  const listeners = { play: onPlay, playing: onPlay, pause, ended: endPlay, emptied: endPlay };
  for (const [type, fn] of Object.entries(listeners)) audio.addEventListener(type, fn);

  function stop() {
    if (stopped) return;
    stopped = true;
    pause();
    for (const [type, fn] of Object.entries(listeners)) audio.removeEventListener(type, fn);
  }

  if (!audio.paused) onPlay();
  return stop;
}

const defaultClient = createClient({ fetch: (...args) => globalThis.fetch(...args) });

export const listReciters = (params) => defaultClient.listReciters(params);
export const allReciters = (params) => defaultClient.allReciters(params);
export const getReciter = (slug) => defaultClient.getReciter(slug);
export const listRecitations = () => defaultClient.listRecitations();
export const listSurahs = () => defaultClient.listSurahs();
export const getAudio = (reciterSlug, recitationSlug, surah, options) =>
  defaultClient.getAudio(reciterSlug, recitationSlug, surah, options);
