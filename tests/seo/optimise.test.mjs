import test from "node:test";
import assert from "node:assert/strict";
import { optimise } from "../../scripts/seo/optimise.mjs";
import { metadataIndex } from "../../src/lib/approved-seo.mjs";

const path = "/services/vat";
const page = { path, title: "VAT services", description: "VAT advice for businesses in the UK." };
const row = { path, query: "private phrase", ctr: 0.01, position: 6, impressions: 100 };

test("Use search signals only to select vetted proposals and ignore raw page text", () => {
  const input = { pages: [{ ...page, title: "<script>untrusted</script>" }], rows: [row, row] };
  const output = optimise(input, []);
  assert.equal(output.suggestions.length, 1);
  assert.match(output.suggestions[0].reason, /low click/);
  assert.equal(output.reviewFile[0].path, path);
  assert.doesNotMatch(JSON.stringify(output), /untrusted|private phrase/);
  assert.equal(metadataIndex(output.reviewFile).size, 1);
  assert.deepEqual(optimise({ pages: output.reviewFile, rows: [row] }, []).suggestions, []);
});

test("Produce local and blog proposals while preserving all previous approvals", () => {
  const previous = optimise({ pages: [page], rows: [row] }, []).reviewFile;
  const input = {
    pages: [
      page,
      { path: "/locations/south-west-london/kingston-upon-thames" },
      { path: "/blog/vat-bad-debt-relief-uk" },
    ],
    rows: [row],
  };
  const { suggestions, reviewFile } = optimise(input, previous);
  assert.equal(suggestions.length, 2);
  assert.match(suggestions[0].title, /Kingston upon Thames/);
  assert.match(suggestions[1].title, /unpaid invoices/);
  assert.deepEqual(reviewFile[0], previous[0]);
  assert.equal(metadataIndex(reviewFile).size, 3);
  assert.deepEqual(optimise(input, reviewFile).reviewFile, reviewFile);
});

test("Do not rewrite healthy, unrecognised, blocked or low-volume pages", () => {
  const pages = [
    page,
    { path: "/blog/secret-slug" },
    { path: "/services/foo" },
    { path: "https://other.example/services/vat" },
  ];
  assert.deepEqual(optimise({ pages }, []).suggestions, []);
  assert.deepEqual(optimise({ pages, rows: [{ ...row, impressions: 18 }] }, []).suggestions, []);
  assert.deepEqual(optimise({ pages, rows: [row], issues: [{ path, code: "noindex" }] }, []).suggestions, []);
  assert.match(
    optimise({ pages, issues: [{ path, code: "duplicate-title" }] }, []).suggestions[0].reason,
    /Distinguish/,
  );
  assert.match(
    optimise({ pages, rows: [{ ...row, position: 13, delta: -4 }] }, []).suggestions[0].reason,
    /drop in clicks/,
  );
});

test("Reject malformed, duplicate and unsafe approval records", () => {
  const [valid] = optimise({ pages: [page], rows: [row] }, []).reviewFile;
  for (const override of [
    { path: "/admin" },
    { path: "/blog/slug?ref=abc" },
    { title: "<b>Never allow markup</b>" },
    { title: "x".repeat(61) },
    { description: "x".repeat(159) },
    { description: null },
    { query: "private" },
  ])
    assert.throws(() => metadataIndex([{ ...valid, ...override }]));
  assert.throws(() => metadataIndex([valid, valid]));
  assert.throws(() => metadataIndex(null));
  assert.equal(metadataIndex([]).size, 0);
});
