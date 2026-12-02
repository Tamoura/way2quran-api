// List every reciter, page by page (Node 18+, no dependencies).
//   node examples/javascript/node-list-reciters.mjs            all reciters (~14 calls at 100 per page)
//   node examples/javascript/node-list-reciters.mjs hosary     only names matching "hosary"
//   W2Q_API_KEY=... node examples/javascript/node-list-reciters.mjs
//                                                              the same, with your API key
// Output: one line per reciter, then a credit line. If you show this data,
// credit Way2Quran with a link to each reciter's page (pageUrl).
import { createClient, Way2QuranError } from "../../clients/javascript/way2quran.mjs";

// Optional: an API key gives you your own daily allowance. It is sent in the
// X-API-Key header, never in the URL. Read it from the environment; never
// commit it.
const api = createClient({ apiKey: process.env.W2Q_API_KEY });
const q = process.argv[2];
let count = 0;

try {
  for await (const r of api.allReciters({ pageSize: 100, q })) {
    count++;
    console.log([r.slug, r.nameEn, r.nameAr, r.countryCode ?? "-", r.pageUrl].join("\t"));
  }
  console.error(`${count} reciter(s). Data: Way2Quran (https://way2quran.com). Terms: https://way2quran.com/en/api-terms`);
} catch (err) {
  if (err instanceof Way2QuranError) {
    console.error(`API error ${err.status}: ${err.message} (requestId: ${err.requestId ?? "n/a"})`);
    if (err.status === 429) console.error(`Daily allowance used. Try again in ${err.retryAfter ?? "a few"} seconds.`);
    if (err.status === 401) console.error("W2Q_API_KEY is wrong or revoked. Unset it to use the keyless allowance.");
    console.error(`Stopped after ${count} reciter(s).`);
    process.exit(1);
  }
  throw err;
}
