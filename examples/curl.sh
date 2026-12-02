#!/usr/bin/env bash
# The quick start with curl + jq: search a reciter, read their recordings,
# get the audio link for one surah, and print the credit you must show.
# Usage: bash examples/curl.sh [search] [surah]      (about 4 calls)
#   e.g. bash examples/curl.sh hosary 1
# Optional API key: export W2Q_API_KEY=... first. It is sent in the X-API-Key
# header (never in the URL), so the calls count against your key's allowance.
set -euo pipefail

API="https://way2quran.com/api/public/v1"
QUERY="${1:-hosary}"
SURAH="${2:-1}"

command -v jq >/dev/null || { echo "This example needs jq: https://jqlang.org/download/" >&2; exit 1; }

# The key, if any, goes in a header. -L follows a 301: the API redirects a slug
# with capitals to the same URL in lowercase.
CURL_OPTS=(-sS -L)
[[ -n "${W2Q_API_KEY:-}" ]] && CURL_OPTS+=(-H "X-API-Key: $W2Q_API_KEY")

# GET a path; print the body on success, or the error (status, message, requestId) and exit.
call() {
  local body status
  body="$(curl "${CURL_OPTS[@]}" -w '\n%{http_code}' "$API$1")"
  status="${body##*$'\n'}"
  body="${body%$'\n'*}"
  if [[ "$status" != "200" ]] || [[ "$(jq -r '.status' <<<"$body" 2>/dev/null)" != "success" ]]; then
    echo "Error $status on $1: $(jq -r '.message // "unexpected answer"' <<<"$body" 2>/dev/null) (requestId: $(jq -r '.requestId // "n/a"' <<<"$body" 2>/dev/null))" >&2
    [[ "$status" == "429" ]] && echo "Daily allowance used. Try again after the RateLimit-Reset seconds." >&2
    [[ "$status" == "401" ]] && echo "W2Q_API_KEY is wrong or revoked. Unset it to use the keyless allowance." >&2
    exit 1
  fi
  printf '%s' "$body"
}

# 1. Search. Lists are paged: read .pagination to know if there is more.
q="$(jq -rn --arg q "$QUERY" '$q|@uri')"
list="$(call "/reciters?q=$q&pageSize=5")"
echo "Search \"$QUERY\": $(jq -r '.pagination | "\(.totalItems) match(es), page \(.currentPage) of \(.totalPages)"' <<<"$list")"
jq -r '.data[] | "  \(.slug)  \(.nameEn) / \(.nameAr)"' <<<"$list"
slug="$(jq -r '.data[0].slug // empty' <<<"$list")"
[[ -n "$slug" ]] || { echo "No reciter matches \"$QUERY\"." >&2; exit 1; }

# 2. The reciter's recordings: one entry per recitation + style.
reciter="$(call "/reciters/$slug")"
echo "Recordings of $slug:"
jq -r '.data.recitations[] | "  \(.slug)  style=\(.style // "none")  \(.surahs | length) surahs"' <<<"$reciter"

# Pick the first recording that has the surah.
pick="$(jq -c --argjson s "$SURAH" '[.data.recitations[] | select(.surahs | index($s))][0] // empty' <<<"$reciter")"
[[ -n "$pick" ]] || { echo "No recording of surah $SURAH for $slug." >&2; exit 1; }
recitation="$(jq -r '.slug' <<<"$pick")"
style="$(jq -r '.style // "none"' <<<"$pick")"   # style=none = the recording without a style

# 3. The audio link and the credit.
audio="$(call "/audio/$slug/$recitation/$SURAH?style=$(jq -rn --arg s "$style" '$s|@uri')")"
echo
echo "Play:   $(jq -r '.data.url' <<<"$audio")"
echo "Credit: $(jq -r '.data.credit.text' <<<"$audio") <$(jq -r '.data.credit.url' <<<"$audio")>"
echo "Show the credit, linked, wherever you play the audio. Stream from media.way2quran.com only."

# 4. An error, on purpose: surah 115 does not exist, so the API answers 400.
echo
echo "And an error on purpose:"
if ! (call "/audio/$slug/$recitation/115" >/dev/null); then
  echo "(expected: errors keep the envelope, with a message and a requestId)"
fi
