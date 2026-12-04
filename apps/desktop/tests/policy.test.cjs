const { test } = require("node:test");
const assert = require("node:assert/strict");
const { appOrigin, trustedNavigation, externalUrl, publicRegistration, desktopLink } = require("../policy.cjs");

test("packaged apps only use the production origin", () => {
  assert.equal(appOrigin(), "https://estatedesk.co.ke");
  for (const url of ["http://estatedesk.co.ke", "https://evil.example", "https://estatedesk.co.ke/login", "https://user@estatedesk.co.ke"]) {
    assert.throws(() => appOrigin(url));
  }
});
test("development permits localhost HTTP, but rejects insecure remote origins", () => {
  assert.equal(appOrigin("http://localhost:3000", false), "http://localhost:3000");
  assert.throws(() => appOrigin("http://example.com", false));
  assert.throws(() => appOrigin("file:///tmp/page.html", false));
});
test("navigation rejects lookalike hosts, credentials and non-web protocols", () => {
  const origin = appOrigin();
  assert.equal(trustedNavigation(`${origin}/dashboard?source=desktop`, origin), true);
  for (const url of ["https://estatedesk.co.ke.evil.example", "https://evil.example", "https://user@estatedesk.co.ke", "javascript:alert(1)", "file:///etc/passwd", "not a url"]) {
    assert.equal(trustedNavigation(url, origin), false);
  }
});
test("external browser launches accept only credential-free HTTPS URLs", () => {
  assert.equal(externalUrl("https://example.com/document.pdf"), "https://example.com/document.pdf");
  for (const url of ["file:///etc/passwd", "javascript:alert(1)", "http://example.com", "https://secret@example.com", "ms-settings:privacy"]) assert.equal(externalUrl(url), null);
});

test("account creation opens on the website while sign-in and recovery stay in the desktop app", () => {
  const origin = appOrigin();
  assert.equal(publicRegistration(`${origin}/register?ref=example`, origin), true);
  assert.equal(publicRegistration(`${origin}/service-providers/register/`, origin), true);
  assert.equal(publicRegistration(`${origin}/login`, origin), false);
  assert.equal(publicRegistration(`${origin}/forgot-password`, origin), false);
  assert.equal(publicRegistration("https://example.com/register", origin), false);
});

test("protocol links keep workspace paths, queries and fragments on the configured origin", () => {
  const origin = appOrigin();
  assert.equal(desktopLink("estatedesk://open/dashboard/org/issues/abc?tab=details#notes", origin),
    `${origin}/dashboard/org/issues/abc?tab=details#notes`);
  for (const link of [
    "estatedesk://open//example.com/dashboard",
    "estatedesk://open/dashboard/%2e%2e/api",
    "estatedesk://open/dashboard/%5c%5cexample.com",
    "estatedesk://open@someone.example/dashboard",
    "estatedesk://open/login?returnTo=/dashboard",
    "estatedesk://open/dashboarding",
  ]) assert.equal(desktopLink(link, origin), null);
});
