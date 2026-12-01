# Changelog

Changes to the Way2Quran public read API (v1) and to this repository.
The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/).
The API's own changelog is in the [developer guide](https://way2quran.com/en/developers#changelog).

v1 is stable: fields may be added, but none will be renamed or removed.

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
