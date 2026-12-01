"""Get the audio link and credit for one surah by one reciter.

    pip install requests
    python examples/python/play_surah_url.py                                   # Al-Hosary, Al-Fatihah
    python examples/python/play_surah_url.py abdul-basit-abdul-samad 36
    python examples/python/play_surah_url.py abdul-basit-abdul-samad 36 mujawwad
    python examples/python/play_surah_url.py abdul-basit-abdul-samad 36 none   # the recording without a style

Prints the URL to stream (open it in a player; do not download, copy or
re-host the file) and the credit to show next to it. About 2-3 calls.
Terms: https://way2quran.com/en/api-terms
"""

import sys

from list_reciters import Way2QuranError, call


def main():
    slug = sys.argv[1] if len(sys.argv) > 1 else "mahmoud-khalil-al-hosary"
    surah = int(sys.argv[2]) if len(sys.argv) > 2 else 1
    style = sys.argv[3] if len(sys.argv) > 3 else None

    try:
        reciter = call(f"/reciters/{slug}")["data"]
        # Each recording = one recitation + one style. Keep those that have the surah.
        recordings = [r for r in reciter["recitations"] if surah in r["surahs"]]
        if style is not None:
            recordings = [r for r in recordings if (r["style"] or "none") == style]
        if not recordings:
            print(f"{reciter['nameEn']} has no recording of surah {surah}"
                  + (f" with style {style}" if style else "") + ".", file=sys.stderr)
            sys.exit(1)

        print(f"{reciter['nameEn']} ({reciter['nameAr']}): recordings of surah {surah}:")
        for r in recordings:
            print(f"  {r['slug']}  style={r['style'] or 'none'}")

        rec = recordings[0]
        audio = call(
            f"/audio/{slug}/{rec['slug']}/{surah}",
            style=rec["style"] or "none",
        )["data"]
    except Way2QuranError as err:
        print(f"API error {err}", file=sys.stderr)
        if err.status == 429:
            print(f"Daily allowance used. Try again in {err.retry_after or 'a few'} seconds.", file=sys.stderr)
        sys.exit(1)

    print()
    print(f"Stream:  {audio['url']}")
    print(f"Style:   {audio['style'] or 'none'}")
    print(f"Credit:  {audio['credit']['text']}  <{audio['credit']['url']}>")
    print("Show the credit, linked, wherever you play the audio.")


if __name__ == "__main__":
    main()
