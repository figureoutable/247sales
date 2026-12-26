// GitHub Actions artifacts in a public repository are not private.
// Encrypt locally before upload. The unlock page is self-contained and makes no requests.
import { webcrypto } from "node:crypto";

export async function derive(subtle, password, salt) {
  const material = await subtle.importKey("raw", new TextEncoder().encode(password), "PBKDF2", false, [
    "deriveKey",
  ]);
  return subtle.deriveKey(
    { name: "PBKDF2", salt, iterations: 600000, hash: "SHA-256" },
    material,
    { name: "AES-GCM", length: 256 },
    false,
    ["encrypt", "decrypt"],
  );
}

export function requirePassphrase(password) {
  if (!password || password.length < 24)
    throw Error("Use a strong SEO_REPORT_PASSWORD (24 or more characters).");
}

export async function seal(content, password) {
  requirePassphrase(password);
  const salt = webcrypto.getRandomValues(new Uint8Array(16));
  const iv = webcrypto.getRandomValues(new Uint8Array(12));
  const key = await derive(webcrypto.subtle, password, salt);
  const data = await webcrypto.subtle.encrypt(
    { name: "AES-GCM", iv },
    key,
    new TextEncoder().encode(content),
  );
  return [salt, iv, data].map((bytes) => Buffer.from(bytes).toString("base64"));
}

function unlock() {
  const form = document.querySelector("form");
  const message = document.querySelector("output");
  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    message.textContent = "Opening…";
    try {
      const [salt, iv, data] = JSON.parse(document.querySelector("#payload").textContent).map((value) =>
        Uint8Array.from(atob(value), (c) => c.charCodeAt(0)),
      );
      const key = await derive(crypto.subtle, form.elements.passphrase.value, salt);
      const plain = await crypto.subtle.decrypt({ name: "AES-GCM", iv }, key, data);
      form.reset();
      const frame = document.createElement("iframe");
      frame.title = "Figures search dashboard";
      frame.sandbox = "allow-scripts allow-downloads allow-popups allow-popups-to-escape-sandbox";
      frame.srcdoc = new TextDecoder().decode(plain);
      document.body.replaceChildren(frame);
    } catch {
      message.textContent =
        "Couldn’t unlock. Check the password and open the downloaded file in a modern browser.";
      form.reset();
    }
  });
}

export async function protect(html, password) {
  const payload = await seal(html, password);
  return (
    '<!doctype html><html lang="en-GB"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">' +
    "<meta http-equiv=\"Content-Security-Policy\" content=\"default-src 'none'; frame-src 'self' about:; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data:; base-uri 'none'; form-action 'none'\">" +
    "<title>Figures • Private report</title><style>body{display:grid;min-height:100dvh;place-items:center;background:#111612;font:17px system-ui;margin:0}form{max-width:380px;margin:16px;padding:36px;background:white;border-radius:22px}h1{letter-spacing:-.06em}input,button{font:inherit;display:block;box-sizing:border-box;width:100%;padding:13px;margin:12px 0;border-radius:12px;border:1px solid #999}button{background:#c6fa36;border:0;cursor:pointer;font-weight:bold}iframe{width:100%;height:100dvh;border:0;background:white}</style>" +
    '<form><b>figures</b><h1>Private SEO report</h1><label>Report password<input name="passphrase" type="password" autocomplete="off" required></label><button>Unlock report</button><output></output></form>' +
    '<script type="application/json" id="payload">' +
    JSON.stringify(payload) +
    "</script><script>" +
    derive.toString() +
    ";(" +
    unlock.toString() +
    ")()</script></html>"
  );
}
