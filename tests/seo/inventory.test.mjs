import test from "node:test";
import assert from "node:assert/strict";
import { hasGovLink } from "../../scripts/seo/inventory.mjs";

test("count GOV.UK links as rendered in an article", () => {
  assert.ok(hasGovLink("Read https://www.gov.uk/vat-returns."));
  assert.ok(hasGovLink("[Tax](https://gov.uk/self-assessment-tax-returns)"));
  assert.ok(hasGovLink("<https://www.gov.uk/register-for-vat>"));
  assert.ok(!hasGovLink("[https://www.gov.uk/tax](https://example.org/)"));
  assert.ok(!hasGovLink("![preview](https://www.gov.uk/preview.png)"));
  assert.ok(!hasGovLink("https://www.gov.uk.example.org/notice"));
  assert.ok(!hasGovLink("`https://www.gov.uk/tax`"));
});
