import assert from "node:assert/strict";
import test from "node:test";
import { POST } from "../../src/app/api/contact/route.ts";

test("the contact form rejects malformed JSON and invalid details before sending email", async t => {
  const mail = t.mock.method(globalThis, "fetch", () => assert.fail("Unexpected mail request"));
  for (const body of ["", "{", "null", "[]", "42", "{}", '{"name":"Test","email":"invalid","message":"Hello"}']) {
    const response = await POST(new Request("https://example.test/api/contact", {
      method: "POST", headers: { "Content-Type": "application/json" }, body,
    }));
    assert.equal(response.status, 400, body);
    assert.ok((await response.json()).error);
  }
  assert.equal(mail.mock.callCount(), 0);
});

test("contact delivery uses a Figures sender and never acknowledges an undelivered lead", async t => {
  const original = { RESEND_API_KEY: process.env.RESEND_API_KEY, RESEND_FROM: process.env.RESEND_FROM };
  t.after(() => {
    for (const [key, value] of Object.entries(original)) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
  });
  const submit = () => POST(new Request("https://example.test/api/contact", {
    method: "POST", body: JSON.stringify({ name: "Visitor", email: "visitor@example.test", message: "Private enquiry" }),
  }));
  const messages = [];
  const responses = [false, true, true];
  t.mock.method(globalThis, "fetch", async (url, init) => {
    assert.equal(url, "https://api.resend.com/emails");
    messages.push(JSON.parse(init.body));
    return Response.json({ message: "private provider error" }, { status: responses.shift() ? 200 : 403 });
  });
  delete process.env.RESEND_API_KEY;
  assert.equal((await submit()).status, 503);
  assert.equal(messages.length, 0);
  process.env.RESEND_API_KEY = "fake";
  process.env.RESEND_FROM = "onboarding@resend.dev";
  const failed = await submit();
  assert.equal(failed.status, 502);
  assert.doesNotMatch(await failed.text(), /private provider error/);
  assert.equal(messages.length, 1);
  delete process.env.RESEND_FROM;
  assert.equal((await submit()).status, 200);
  assert.equal(messages.length, 3);
  for (const payload of messages) assert.equal(payload.from, "Figures <joshua@tryfigures.com>");
  assert.equal(messages[1].reply_to, "visitor@example.test");
  assert.deepEqual(messages[1].to, ["joshua@tryfigures.com"]);
  assert.deepEqual(messages[2].to, ["visitor@example.test"]);
  assert.equal(messages[2].reply_to, "joshua@tryfigures.com");
  assert.doesNotMatch(messages[2].text, /Private enquiry/);
});
