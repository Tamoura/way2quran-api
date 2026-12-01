# Contributing

Thank you for helping other developers use the Way2Quran API.

## Reporting a problem

- **API answers something wrong, or an error you do not expect:** open a
  [bug report](../../issues/new?template=bug.yml). Include the request URL,
  the HTTP status, the `message` and the `requestId` from the answer.
- **A question about using the API:** open a
  [question](../../issues/new?template=question.yml).
- Never post personal data, cookies or keys in an issue.

## Changing this repository

Pull requests are welcome for the docs, the examples and the JavaScript client.

1. Keep the client dependency-free and working in both browsers and Node 18+.
2. Run the unit tests: `npm test` (no network).
3. If you change how the client talks to the API, also run `npm run test:live`
   once (about 10 calls). The daily allowance is 1,000 calls per IP, so do
   not run live tests in a loop or in CI on every push.
4. Every example must handle errors (HTTP status, `status !== "success"`,
   non-JSON answers), follow `pagination` where it lists, and show the credit
   wherever it plays or links audio.
5. Never download, copy or commit audio files. Stream them from
   media.way2quran.com only (see the [API terms](https://way2quran.com/en/api-terms)).
6. Update `README.md` and `README.ar.md` together, and add a line to
   `CHANGELOG.md`.

The API itself is not developed in this repository. If you think the API
should change, open a question issue and describe what you need.

By contributing, you agree that your code is released under the MIT License
in [LICENSE](LICENSE).
