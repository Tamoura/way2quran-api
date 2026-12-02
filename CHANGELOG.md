# Changelog

Changes to the Way2Quran public read API (v1) and to this repository.
The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/).
The API's own changelog is in the [developer guide](https://way2quran.com/en/developers#changelog).

v1 is stable: fields may be added, but none will be renamed or removed.

## [1.1.0] - 2026-12-02

### API

- **API keys** (optional): send one in the `X-API-Key` header, never in the
  URL. A valid key has its own daily allowance (10,000 calls a day to start)
  and the `RateLimit-*` headers show it. A wrong or revoked key answers
  `401 Invalid API key`, with no fallback to the keyless allowance. Keyless
  use stays at 1,000 calls a day per IP. Keys are created by the Way2Quran
  team on request: https://way2quran.com/en/contact-us
- **Report plays:** `POST /plays/heartbeat` (key required, 401 without).
  Body `{ sessionId, reciterSlug, recitationSlug, surah, positionSec?,
  playedSec? }`, a new UUID per play; send it every 30 s while the audio
  plays and stop on pause or end. Answers 204. Per key: 600 heartbeats a
  minute and 1,000 plays at the same time.
- **Search (`q`)** matches common Latin spellings of a name: o/u, i/e/y,
  doubled letters, and `al-`/`el-` typed or left out (Husary, Hussary and
  Hosary all find Mahmoud Khalil Al Hosary). Arabic matching is unchanged.
- **Case-insensitive slugs:** a slug with capitals on `/reciters/{slug}` or
  `/audio/{reciterSlug}/{recitationSlug}/{surah}` answers 301 to the same
  path in lowercase, keeping the query string (`Cache-Control: public,
  max-age=600`, open CORS). Canonical slugs stay lowercase; a slug invalid
  in any case still answers 400.

### Repository

- `openapi.json` synced with the live spec.
- Client: `createClient({ apiKey })` sends `X-API-Key`;
  `client.playHeartbeat(beat)`; `reportPlays(audio, { apiKey, reciterSlug,
  recitationSlug, surah })` reports an `<audio>` element's plays (a beat on
  play, then every 30 s; stops on pause and end; a new `sessionId` per play;
  returns `stop()`). Tests cover the key header, 401, a followed 301 and
  the heartbeat timing (fake clock, no network).
- Live tests for spelling variants, the 301, a wrong key and keyless plays.
- Examples: an optional `W2Q_API_KEY` in `curl.sh` and
  `node-list-reciters.mjs`; `browser-player.html` reports plays when given
  a key.
- README and README.ar: API keys, Report plays, Search and slug sections;
  301, 401 and 409 in the errors table.

## [1.0.0] - 2026-12-01

### API

- v1 launched: `/reciters`, `/reciters/{slug}`, `/recitations`, `/surahs`,
  `/audio/{reciterSlug}/{recitationSlug}/{surah}`. Keyless, 1,000 calls a day
  per IP, answers cached for 10 minutes, `RateLimit-*` headers.
- Base URL index: `GET /` lists the endpoints and links to the docs.
- The API's own OpenAPI 3.1 document at `/openapi.json`.
- Several recordings of one recitation are listed apart: each entry in
  `/reciters/{slug}` has a `style`, and `/audio/...?style=` picks one
  (`style=none` for the recording without a style). The audio answer
  reports the `style` served.
- Search (`q`) matches like the site search: diacritics, spacing and alef
  forms are ignored.

### Repository

- README in English and Arabic, with the quick start, endpoints, errors,
  limits and credit rules.
- `openapi.json` copy and `scripts/sync-spec.mjs` to refresh it.
- Dependency-free JavaScript client (`clients/javascript/way2quran.mjs`) with
  unit tests (mocked fetch) and live tests.
- Examples: curl, browser player, Node and Python reciter listing, Python
  surah audio link.
