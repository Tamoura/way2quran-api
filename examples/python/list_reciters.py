"""List every reciter, page by page.

    pip install requests
    python examples/python/list_reciters.py            # all reciters (~14 calls at 100 per page)
    python examples/python/list_reciters.py hosary     # only names matching "hosary"

If you show this data, credit Way2Quran with a link to each reciter's page (pageUrl).
Terms: https://way2quran.com/en/api-terms
"""

import sys

import requests

API = "https://way2quran.com/api/public/v1"


class Way2QuranError(Exception):
    def __init__(self, status, message, request_id=None, retry_after=None):
        super().__init__(f"{status}: {message} (requestId: {request_id or 'n/a'})")
        self.status = status
        self.message = message
        self.request_id = request_id
        self.retry_after = retry_after


def call(path, **params):
    """GET a path and return the success envelope, or raise Way2QuranError."""
    try:
        res = requests.get(API + path, params=params, timeout=15)
    except requests.RequestException as exc:
        raise Way2QuranError(0, f"network error: {exc}") from exc
    try:
        body = res.json()
    except ValueError:
        body = {}
    if res.ok and body.get("status") == "success":
        return body
    raise Way2QuranError(
        res.status_code,
        body.get("message", f"unexpected answer (HTTP {res.status_code})"),
        body.get("requestId") or res.headers.get("X-Request-Id"),
        res.headers.get("RateLimit-Reset"),
    )


def all_reciters(q=None, page_size=100):
    """Yield every reciter, one page per call, until pagination.totalPages."""
    page = 1
    while True:
        params = {"page": page, "pageSize": page_size}
        if q:
            params["q"] = q
        body = call("/reciters", **params)
        yield from body["data"]
        if not body["data"] or page >= body["pagination"]["totalPages"]:
            return
        page += 1


def main():
    q = sys.argv[1] if len(sys.argv) > 1 else None
    count = 0
    try:
        for r in all_reciters(q):
            count += 1
            print("\t".join([r["slug"], r["nameEn"], r["nameAr"], r["countryCode"] or "-", r["pageUrl"]]))
    except Way2QuranError as err:
        print(f"API error {err}", file=sys.stderr)
        if err.status == 429:
            print(f"Daily allowance used. Try again in {err.retry_after or 'a few'} seconds.", file=sys.stderr)
        print(f"Stopped after {count} reciter(s).", file=sys.stderr)
        sys.exit(1)
    print(f"{count} reciter(s). Data: Way2Quran (https://way2quran.com).", file=sys.stderr)


if __name__ == "__main__":
    main()
