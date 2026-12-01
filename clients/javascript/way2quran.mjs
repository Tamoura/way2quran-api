// way2quran.mjs: a tiny, dependency-free client for the Way2Quran public read API (v1).
// Works in browsers and in Node 18+ (anything with a global fetch).
// Spec: https://way2quran.com/api/public/v1/openapi.json
// Terms: https://way2quran.com/en/api-terms. Show `credit` wherever you play audio.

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
 * Create a client. Every option is optional.
 * @param {{baseUrl?: string, fetch?: typeof fetch, headers?: Record<string,string>}} [options]
 */
export function createClient(options = {}) {
  const baseUrl = (options.baseUrl ?? DEFAULT_BASE_URL).replace(/\/+$/, "");
  const fetchImpl = options.fetch ?? globalThis.fetch;
  const headers = { Accept: "application/json", ...(options.headers ?? {}) };
  if (typeof fetchImpl !== "function") {
    throw new Error("No fetch available: use Node 18+ or pass options.fetch");
  }

  /** @returns {Promise<any>} the full success envelope */
  async function call(path, query = {}) {
    const qs = new URLSearchParams();
    for (const [k, v] of Object.entries(query)) {
      if (v !== undefined && v !== null && v !== "") qs.set(k, String(v));
    }
    const search = qs.toString();
    const url = baseUrl + path + (search ? `?${search}` : "");

    let res;
    try {
      res = await fetchImpl(url, { headers });
    } catch (err) {
      throw new Way2QuranError(`Network error: ${err?.message ?? err}`, { status: 0 });
    }

    const resetHeader = res.headers.get("RateLimit-Reset");
    const retryAfter = resetHeader !== null && Number.isFinite(Number(resetHeader)) ? Number(resetHeader) : null;
    const headerId = res.headers.get("X-Request-Id");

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
  };
}

const defaultClient = createClient({ fetch: (...args) => globalThis.fetch(...args) });

export const listReciters = (params) => defaultClient.listReciters(params);
export const allReciters = (params) => defaultClient.allReciters(params);
export const getReciter = (slug) => defaultClient.getReciter(slug);
export const listRecitations = () => defaultClient.listRecitations();
export const listSurahs = () => defaultClient.listSurahs();
export const getAudio = (reciterSlug, recitationSlug, surah, options) =>
  defaultClient.getAudio(reciterSlug, recitationSlug, surah, options);
