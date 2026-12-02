# Way2Quran public API

[العربية](README.ar.md)

Build Qur'an recitation into your website or app. The **Way2Quran public read API** is free and read-only, and needs no sign-up. A key is optional: it gives you your own daily allowance and lets you report plays. It gives you the [Way2Quran](https://way2quran.com) catalogue of reciters, recitations (qira'at and riwayat) and surahs, plus a streaming link and a credit line for each surah's audio.

This repository holds what you need to get started:

| Path | What it is |
|------|------------|
| [`openapi.json`](openapi.json) | A copy of the live OpenAPI 3.1 document. Refresh it with `npm run sync-spec`. |
| [`clients/javascript/way2quran.mjs`](clients/javascript/way2quran.mjs) | A tiny, dependency-free ES module client for browsers and Node 18+. |
| [`examples/`](examples) | Runnable examples in curl, JavaScript (browser and Node) and Python. |

- **Guide:** https://way2quran.com/en/developers
- **Terms of use:** https://way2quran.com/en/api-terms
- **Spec (live):** https://way2quran.com/api/public/v1/openapi.json

## Contents

- [Why this API exists](#why-this-api-exists)
- [How it fits together](#how-it-fits-together)
- [Quick start](#quick-start)
- [Basics](#basics)
- [Endpoints](#endpoints)
- [Several recordings of one recitation](#several-recordings-of-one-recitation-style)
- [Errors](#errors)
- [Limits and caching](#limits-and-caching)
- [API keys](#api-keys)
- [Report plays](#report-plays)
- [Credit and terms](#credit-and-terms)
- [JavaScript client](#javascript-client)
- [Examples](#examples)
- [Report a problem](#report-a-problem)
- [License](#license)

## Why this API exists

Way2Quran hosts recitations from reciters across the Islamic world. Many developers want to add recitation to a prayer app, a learning site or a mosque screen, but hosting thousands of hours of audio is costly and hard to keep correct. This API lets you list what we have and stream it from our media host, as long as you credit the source and play the audio from us.

**Who it is for:** web and app developers, students and hobbyists building Qur'an tools, and anyone who needs a reliable list of reciters, riwayat and surahs.

| As a... | I want to... | So that... |
|---------|--------------|------------|
| App developer | search reciters by Arabic or English name | users can find a reciter they know |
| App developer | list a reciter's recordings and the surahs each has | I only offer surahs that can actually play |
| Web developer | get a stream URL and a credit for one surah | I can play it in an `<audio>` element and credit it correctly |
| Data user | page through every reciter | I can build my own index or picker |
| App developer with heavy traffic | send an API key | my app gets its own daily allowance instead of sharing 1,000 calls per IP |
| App developer with a player | report plays while audio plays | listeners in my app count on Way2Quran, like listeners on the site |

## How it fits together

```mermaid
graph TD
  dev["Your app or website"]
  api["Way2Quran public API<br/>way2quran.com/api/public/v1<br/>JSON, read-only"]
  media["Media host<br/>media.way2quran.com<br/>MP3 audio"]
  site["way2quran.com<br/>reciter pages (credit links)"]
  user["Your users"]

  dev -- "GET reciters, surahs, audio links<br/>(optional X-API-Key)" --> api
  dev -. "POST /plays/heartbeat every 30 s<br/>while audio plays (key required)" .-> api
  user -- "streams audio" --> media
  user -- "follows the credit link" --> site
  dev -- "shows player + credit" --> user
```

Your app reads data from the API. The audio itself always streams from `media.way2quran.com`, and the credit links back to the reciter's page on `way2quran.com`. With a key, your player can also report plays (the dotted line).

## Quick start

Base URL:

```
https://way2quran.com/api/public/v1
```

1. **Find a reciter:** `GET /reciters?q=hosary` (Husary, Hussary and El-Hosary work too), or page through `GET /reciters`.
2. **Get the reciter's recordings:** `GET /reciters/{slug}` lists each recording with the surahs it has.
3. **Get the audio link:** `GET /audio/{reciterSlug}/{recitationSlug}/{surah}`, then play `data.url` and show `data.credit`.

```mermaid
sequenceDiagram
  autonumber
  participant App as Your app
  participant API as way2quran.com/api/public/v1
  participant Media as media.way2quran.com
  actor User

  App->>API: GET /reciters?q=hosary
  API-->>App: 200 { data: [ { slug: "mahmoud-khalil-al-hosary", ... } ], pagination }
  App->>API: GET /reciters/mahmoud-khalil-al-hosary
  API-->>App: 200 { data: { recitations: [ { slug, style, surahs: [1..114] }, ... ] } }
  Note over App: pick a recording (recitation + style)<br/>and a surah it has
  App->>API: GET /audio/mahmoud-khalil-al-hosary/hafs-an-asim/112?style=mujawwad
  API-->>App: 200 { data: { url, style, timingsUrl, credit: { text, url } } }
  App->>User: show the player and the credit (text linked to credit.url)
  User->>Media: stream data.url
  Media-->>User: audio/mpeg
```

The same flow with curl:

```bash
curl "https://way2quran.com/api/public/v1/reciters?q=hosary"
curl "https://way2quran.com/api/public/v1/reciters/mahmoud-khalil-al-hosary"
curl "https://way2quran.com/api/public/v1/audio/mahmoud-khalil-al-hosary/hafs-an-asim/112?style=mujawwad"
```

```json
{
  "status": "success",
  "data": {
    "url": "https://media.way2quran.com/mahmoud-khalil-al-hosary-(mujawad)/hafs-an-asim/112.mp3",
    "style": "mujawwad",
    "timingsUrl": null,
    "credit": {
      "text": "Mahmoud Khalil Al Hosary — Way2Quran",
      "url": "https://way2quran.com/ar/reciters/mahmoud-khalil-al-hosary"
    }
  }
}
```

Use the URL exactly as the API returns it. Do not build audio URLs yourself.

## Basics

- Every read route is a `GET` request and answers JSON. `HEAD` and `OPTIONS` also work. The one write route is `POST /plays/heartbeat`, for key holders (see [Report plays](#report-plays)).
- Success: `{ "status": "success", "data": … }`. Lists that page add `"pagination"`.
- Any website may call the API from the browser (CORS is open to every origin, and the `X-API-Key` and `Content-Type` headers are allowed). No cookies are sent or needed.
- Slugs are lowercase: letters, digits, hyphens, apostrophes and brackets. Surahs are numbered 1 to 114.
- **Slugs are case-insensitive; capitals redirect with 301.** See [Slugs with capitals](#slugs-with-capitals).
- Each item has an Arabic name (`nameAr`) and an English name (`nameEn`). `pageUrl` links the item's page on way2quran.com.
- `photoUrl` can be `null` or a placeholder image, and `countryCode` (ISO 3166-1, e.g. `EG`) can be `null`.
- **v1 is stable:** we may add fields, but we will not rename or remove any. Ignore fields you do not know.

## Endpoints

All paths are relative to the base URL. For every field, see [`openapi.json`](openapi.json).

| Method and path | Parameters | Returns |
|-----------------|------------|---------|
| `GET /` | none | The API index: its endpoints and links to the docs. |
| `GET /reciters` | `page` (from 1, default 1), `pageSize` (1 to 100, default 20), `q` (part of a name, Arabic or English, up to 100 characters) | The reciters, in the order the site shows them, plus `pagination`. See [Search](#search-q) for how `q` matches. |
| `GET /reciters/{slug}` | `slug` from `/reciters` | One reciter with each recording (`slug`, `nameAr`, `nameEn`, `style`, `surahs`). |
| `GET /recitations` | none | The recitations held by at least one reciter. `type` is `riwaya`, `qiraa`, `tariq` or `jam`. |
| `GET /surahs` | none | All 114 surahs in order, with `verseCount` and `page` (first Madinah mushaf page). |
| `GET /audio/{reciterSlug}/{recitationSlug}/{surah}` | `surah` 1 to 114; optional `style` | The audio `url`, the `style` of the recording served, `timingsUrl` (verse timings, `null` for now) and the `credit` to show. |
| `POST /plays/heartbeat` | JSON body; `X-API-Key` required | `204` with no body. Reports a real play; see [Report plays](#report-plays). |
| `GET /openapi.json` | none | The OpenAPI 3.1 document. Load it in Swagger, Postman or a code generator. |

### Search (`q`)

`q` matches part of a name in Arabic or English, as the site search does:

- Diacritics, spacing and alef forms are ignored.
- Common Latin spellings of a name match each other: `o`/`u`, `i`/`e`/`y`, doubled letters, and `al-`/`el-` typed or left out. `q=Husary`, `q=Hussary`, `q=Hosary` and `q=El-Hosary` all find Mahmoud Khalil Al Hosary.
- Arabic matching is unchanged: `q=الحصري` finds the same reciters.

### Slugs with capitals

Canonical slugs are lowercase, but a slug in any case works. On `/reciters/{slug}` and `/audio/{reciterSlug}/{recitationSlug}/{surah}`, a slug with capitals answers **301** with `Location` set to the same path in lowercase. The query string is kept, the redirect is cached (`Cache-Control: public, max-age=600`) and it has open CORS, so browsers follow it too.

```bash
curl -sI "https://way2quran.com/api/public/v1/reciters/Mahmoud-Khalil-Al-Hosary?x=1"
# HTTP/2 301
# location: /api/public/v1/reciters/mahmoud-khalil-al-hosary?x=1
# cache-control: public, max-age=600
# access-control-allow-origin: *
```

`fetch`, browsers and most HTTP libraries follow the redirect on their own. With curl, add `-L`. If your client does not follow redirects, lowercase the slug yourself. Store and link the lowercase slug. A slug that is invalid in any case (for example one with a space) still answers `400`.

```mermaid
flowchart LR
  Q["GET /reciters/Mahmoud-Khalil-Al-Hosary"] --> V{"valid slug<br/>in any case?"}
  V -- no --> E400["400 fail"]
  V -- "yes, has capitals" --> R301["301<br/>Location: /reciters/mahmoud-khalil-al-hosary"]
  R301 --> Q2["GET /reciters/mahmoud-khalil-al-hosary"]
  V -- "yes, lowercase" --> OK["200 success"]
  Q2 --> OK
```

### Pagination

`/reciters` answers one page at a time:

```json
"pagination": { "currentPage": 1, "pageSize": 100, "totalItems": 1322, "totalPages": 14 }
```

Ask for `page=1`, `page=2`, ... until `currentPage` reaches `totalPages`. With `pageSize=100`, the full list takes about 14 calls. Cache it: it changes rarely.

```mermaid
flowchart TD
  A["page = 1"] --> B["GET /reciters?page=page&pageSize=100"]
  B --> C{"status 200 and<br/>status = success?"}
  C -- no --> E["Stop: show message + requestId<br/>(429: wait RateLimit-Reset seconds)"]
  C -- yes --> D["Use data[]"]
  D --> F{"page >= pagination.totalPages?"}
  F -- yes --> G["Done"]
  F -- no --> H["page = page + 1"] --> B
```

## Several recordings of one recitation (`style`)

A reciter can have more than one recording of the same recitation. For example, Mahmoud Khalil Al-Hosary has Hafs an Asim as `murattal`, `mujawwad` and `moaallam` (teaching), and other riwayat with no style.

- `/reciters/{slug}` lists each recording separately, with its `style`. `style` is `null` for a recording without one.
- To get one recording, add `?style=` to the audio request: `?style=mujawwad`, or `?style=none` for the recording without a style.
- Without `style`, you get the first recording that has the surah, as on the website. The answer's `style` field tells you which one you got.

```mermaid
flowchart LR
  R["GET /reciters/{slug}"] --> L["recitations[]: one entry per<br/>recitation + style"]
  L --> P{"style of the<br/>chosen entry"}
  P -- "a string, e.g. mujawwad" --> A1["/audio/...?style=mujawwad"]
  P -- "null" --> A2["/audio/...?style=none"]
  P -- "you do not care" --> A3["/audio/... (no style)<br/>first recording that has the surah"]
```

## Errors

Errors keep the same envelope, with a `message` you can show and a `requestId` to quote if you report a problem.

```json
{
  "status": "fail",
  "requestId": "09d4a363-a4ab-4170-bf16-0dc469069405",
  "message": "surah must be an integer from 1 to 114"
}
```

| Status | Meaning | What to do |
|--------|---------|------------|
| 301 | Not an error: a slug with capitals. `Location` is the lowercase URL. | Follow it (`curl -L`), or send lowercase slugs. |
| 400 | A bad parameter, for example a surah outside 1 to 114 or a slug with characters other than letters, digits, hyphens, apostrophes and brackets. On `/plays/heartbeat`, a bad body or an unknown reciter, recitation or surah. | Fix the request. Do not retry it as is. |
| 401 | A wrong or revoked API key (`Invalid API key`), or `/plays/heartbeat` without a key. | Fix or remove the key. A wrong key never falls back to the keyless allowance. |
| 404 | No such reciter, recitation, surah audio or route. For example, a reciter without that surah, or a `style` the reciter does not have. | Check `/reciters/{slug}` for what exists. |
| 409 | `/plays/heartbeat`: this `sessionId` belongs to another key. | Make a new UUID for each play. |
| 429 | You used today's allowance. On `/plays/heartbeat`: more than 600 heartbeats a minute, or more than 1,000 plays at the same time, for your key. | Wait `RateLimit-Reset` seconds. For plays, send fewer beats (one per play every 30 s). |
| 503 | The API is switched off for maintenance. | Try again later. |

Always check both the HTTP status and `status === "success"`. A gateway can answer with a non-JSON page, so handle a body that does not parse, too. Every example in this repo does.

## Limits and caching

- Without a key you can make **1,000 calls a day from each IP address**.
- With an [API key](#api-keys), your key has its own daily allowance: **10,000 calls a day** to start, more on request.
- Answers are cached for **10 minutes**. A cached answer does not count toward your allowance, and its RateLimit headers may come from the cached copy.
- Cache what you can on your side too: the reciter and surah lists change rarely.
- We may limit or block use that harms the service or breaks the terms.

| Header | Meaning |
|--------|---------|
| `RateLimit-Limit` | Your daily allowance: your key's, when you send one. |
| `RateLimit-Remaining` | Calls left today. |
| `RateLimit-Reset` | Seconds until the allowance resets. |

## API keys

You do not need a key to use the API. A key gives you your own daily allowance (10,000 calls a day to start, more on request), and it lets the plays in your app count as listening on Way2Quran (see [Report plays](#report-plays)).

**Get a key:** keys are created by the Way2Quran team on request. [Contact us](https://way2quran.com/en/contact-us) with the name of your app or site, what it does, and roughly how many calls a day you expect.

**Use it:**

- Send it in the `X-API-Key` header on every call. **Never put it in a URL** (URLs end up in logs, history and referrers).
- With a key, the `RateLimit-*` headers show your key's allowance, not your IP's.
- A wrong or revoked key gets **401** `{"status":"fail","message":"Invalid API key"}`. It does **not** fall back to the keyless allowance: fix the key or remove the header.
- Keep the key out of your repository: read it from an environment variable or a secret store. A key that ships in a web page or app can be read by anyone who looks; if yours leaks, contact us for a new one.

```bash
curl -H "X-API-Key: $W2Q_API_KEY" "https://way2quran.com/api/public/v1/reciters?q=hosary"
```

```js
import { createClient } from "./clients/javascript/way2quran.mjs";
const api = createClient({ apiKey: process.env.W2Q_API_KEY });
const { data } = await api.listReciters({ q: "hosary" });
```

```mermaid
flowchart TD
  A["Request"] --> K{"X-API-Key header?"}
  K -- no --> IP["Keyless allowance<br/>1,000 calls a day per IP"]
  K -- yes --> V{"Key valid<br/>and active?"}
  V -- no --> E["401 Invalid API key<br/>(no fallback to keyless)"]
  V -- yes --> KEY["Your key's allowance<br/>10,000 calls a day to start<br/>RateLimit-* show it"]
  IP --> L{"allowance left?"}
  KEY --> L
  L -- yes --> OK["200 success"]
  L -- no --> T["429: wait RateLimit-Reset seconds"]
```

## Report plays

If you play our audio, tell us while it plays, so listeners in your app count on Way2Quran (in "listening now" and in each reciter's listening totals). This needs a key. Heartbeats do not count toward your daily request allowance.

1. When a play starts, make a new `sessionId` (a UUID, for example `crypto.randomUUID()`). Keep it for every beat of that play.
2. While the audio plays, send `POST /api/public/v1/plays/heartbeat` with your key **every 30 seconds**.
3. **Stop sending** when playback pauses or ends.

Body (JSON):

| Field | Type | Required | Meaning |
|-------|------|----------|---------|
| `sessionId` | string (UUID) | yes | A new UUID for each play. |
| `reciterSlug` | string | yes | As used in `/audio/...`. |
| `recitationSlug` | string | yes | As used in `/audio/...`. |
| `surah` | integer 1 to 114 | yes | The surah playing. |
| `positionSec` | number ≥ 0 | no | Where playback is in the track. |
| `playedSec` | number ≥ 0 | no | Seconds actually played so far in this play (pauses not counted). |

A counted beat answers **204** with no body. Limits per key: **600 heartbeats a minute** and **1,000 plays at the same time** (429 past either). Errors: 400 bad body or unknown reciter, recitation or surah; 401 no key or a wrong key; 409 the `sessionId` belongs to another key.

```bash
curl -i -X POST "https://way2quran.com/api/public/v1/plays/heartbeat" \
  -H "X-API-Key: $W2Q_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{"sessionId":"6f1c2a9e-3b7d-4c51-9a0e-1d2b3c4d5e6f","reciterSlug":"mahmoud-khalil-al-hosary","recitationSlug":"hafs-an-asim","surah":1,"positionSec":30,"playedSec":30}'
# HTTP/2 204
```

In a browser, the client's `reportPlays()` does all of this for an `<audio>` element:

```js
import { reportPlays } from "./clients/javascript/way2quran.mjs";

const audio = document.querySelector("audio");
const stop = reportPlays(audio, {
  apiKey: "YOUR_KEY",
  reciterSlug: "mahmoud-khalil-al-hosary",
  recitationSlug: "hafs-an-asim",
  surah: 1,
  onError: (err) => console.warn("play report failed", err.status, err.message),
});
// Before you play another surah: stop(), then call reportPlays() again.
```

```mermaid
sequenceDiagram
  autonumber
  actor User
  participant Player as Your player
  participant API as /plays/heartbeat
  User->>Player: play
  Note over Player: sessionId = crypto.randomUUID()
  Player->>API: POST beat (X-API-Key, sessionId, playedSec 0)
  API-->>Player: 204
  loop every 30 s while playing
    Player->>API: POST beat (same sessionId, positionSec, playedSec)
    API-->>Player: 204
  end
  User->>Player: pause
  Note over Player: no beats while paused
  User->>Player: resume
  Player->>API: POST beat (same sessionId)
  Note over Player: ended: stop, next play gets a new sessionId
```

```mermaid
stateDiagram-v2
  [*] --> Idle
  Idle --> Playing: play (new sessionId)
  Playing --> Playing: every 30 s, send a beat
  Playing --> Paused: pause (stop beats)
  Paused --> Playing: resume (same sessionId)
  Playing --> Idle: ended (next play is new)
  Playing --> [*]: 401 or stop()
  Paused --> [*]: stop()
```

## Credit and terms

Using the API or the audio means you accept the [API terms of use](https://way2quran.com/en/api-terms). In short:

1. **Show the credit.** Wherever you play our audio or show our data, show the credit where users can see it, linked to the reciter's page on way2quran.com. Each audio answer gives you the text and link to use, for example:

   ```html
   <a href="https://way2quran.com/ar/reciters/mahmoud-khalil-al-hosary">Mahmoud Khalil Al Hosary — Way2Quran</a>
   ```

   Use `data.credit.text` as the link text and `data.credit.url` as the link.
2. **Stream or link only.** Play the audio from `media.way2quran.com` only.
3. **Never copy, re-host or redistribute the audio.** Do not download the files to keep or share them, do not put them on your own servers or any other service, do not sell them, and never edit a recitation (no cuts, remixes, music or ads inside it).
4. **Respect the Qur'an.** Do not use the recitations or data in a disrespectful or misleading context, or in a way that suggests Way2Quran or a reciter endorses your product.

The terms page is the authority. If this summary and the terms differ, the terms win.

## JavaScript client

[`clients/javascript/way2quran.mjs`](clients/javascript/way2quran.mjs) is one file with no dependencies. Copy it into your project, or import it from this repo.

```js
import { listReciters, allReciters, getReciter, listRecitations, listSurahs, getAudio, Way2QuranError }
  from "./clients/javascript/way2quran.mjs";
// With a key: const api = createClient({ apiKey }); then api.listReciters(...) and so on.

try {
  const { data, pagination } = await listReciters({ q: "hosary", page: 1, pageSize: 20 });
  const reciter = await getReciter(data[0].slug);
  const rec = reciter.recitations.find((r) => r.surahs.includes(1));
  const audio = await getAudio(reciter.slug, rec.slug, 1, { style: rec.style }); // null -> style=none
  console.log(audio.url, audio.credit.text, audio.credit.url);

  for await (const r of allReciters({ pageSize: 100 })) console.log(r.slug); // every page
} catch (err) {
  if (err instanceof Way2QuranError) {
    console.error(err.status, err.message, err.requestId, err.retryAfter);
  } else throw err;
}
```

| Function | Returns |
|----------|---------|
| `listReciters({ page, pageSize, q })` | `{ data: Reciter[], pagination }` |
| `allReciters({ pageSize = 100, q })` | async iterator over every reciter, one call per page |
| `getReciter(slug)` | `ReciterDetail` with `recitations[]` |
| `listRecitations()` | `Recitation[]` |
| `listSurahs()` | `Surah[]` (114) |
| `getAudio(reciterSlug, recitationSlug, surah, { style })` | `{ url, style, timingsUrl, credit }`. `style: null` sends `style=none`. Leave it out for the default recording. |
| `createClient({ baseUrl, fetch, headers, apiKey })` | the same functions with your own `fetch`, headers or API key (sent as `X-API-Key`) |
| `client.playHeartbeat({ sessionId, reciterSlug, recitationSlug, surah, positionSec, playedSec })` | one play heartbeat; needs `apiKey`; resolves on 204 |
| `reportPlays(audio, { apiKey, reciterSlug, recitationSlug, surah, onError })` | reports an `<audio>` element's plays: a beat on play, then every 30 s while it plays; stops on pause and end; a new `sessionId` per play; returns `stop()`. Failures go to `onError`; a 401 stops it. |

Redirects are followed (`fetch` does by default), so a slug with capitals works. Every failure throws `Way2QuranError` with `status` (HTTP status, `0` for a network failure), `message`, `requestId` and `retryAfter` (seconds from `RateLimit-Reset`, when sent). Types are in JSDoc, so editors autocomplete them.

Tests:

```bash
npm test            # unit tests with a mocked fetch and a fake clock (no network)
npm run test:live   # against the live API, about 16 calls
```

## Examples

| Example | Run | Shows |
|---------|-----|-------|
| [`examples/curl.sh`](examples/curl.sh) | `bash examples/curl.sh hosary 1` (needs `jq`); with a key: `W2Q_API_KEY=... bash examples/curl.sh hosary 1` | the quick start, recordings and styles, the credit, an error on purpose, the key header |
| [`examples/javascript/browser-player.html`](examples/javascript/browser-player.html) | open the file in a browser; to report plays, serve the repo (`python3 -m http.server 3100`) and open `http://localhost:3100/examples/javascript/browser-player.html` | search (paged), pick a recording and surah, play, show the credit; with a key, report plays with `reportPlays()` |
| [`examples/javascript/node-list-reciters.mjs`](examples/javascript/node-list-reciters.mjs) | `node examples/javascript/node-list-reciters.mjs [search]`; with a key: `W2Q_API_KEY=... node ...` | paging through every reciter with the client, with an optional key |
| [`examples/python/list_reciters.py`](examples/python/list_reciters.py) | `python examples/python/list_reciters.py [search]` | paging through every reciter with `requests` |
| [`examples/python/play_surah_url.py`](examples/python/play_surah_url.py) | `python examples/python/play_surah_url.py abdul-basit-abdul-samad 36 mujawwad` | one surah's stream URL, style and credit |

Python examples need `pip install -r examples/python/requirements.txt`. Node examples need Node 18 or newer. Listing every reciter costs about 14 calls, so do not run it in a loop.

## Report a problem

[Open an issue](../../issues/new/choose) in this repository. For an API error, include the request URL, the HTTP status, the `message` and the `requestId`. Please do not post personal data.

## License

The code in this repository (client, examples, scripts) is under the [MIT License](LICENSE). The **audio and data** served by the API are **not** covered by MIT: they are governed by the [API terms of use](https://way2quran.com/en/api-terms). See [NOTICE](NOTICE).
