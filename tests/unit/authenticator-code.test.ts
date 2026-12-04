import assert from "node:assert/strict";
import test from "node:test";
import { createAuthenticatorSecret, createRecoveryCodes, matchAuthenticatorCounter, recoveryCodeHash } from "../../apps/web/src/lib/auth/authenticator-code";

const vectorSecret = "GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ";

test("authenticator matching follows the SHA-1 TOTP vector and bounds clock skew", () => {
  assert.equal(matchAuthenticatorCounter(vectorSecret, "287082", 59_000), BigInt(1));
  assert.equal(matchAuthenticatorCounter(vectorSecret, "287082", 89_000), BigInt(1));
  assert.equal(matchAuthenticatorCounter(vectorSecret, "287082", 119_000), null);
  assert.equal(matchAuthenticatorCounter(vectorSecret, "000000", 59_000), null);
  assert.equal(matchAuthenticatorCounter("INVALID", "287082", 59_000), null);
  assert.match(createAuthenticatorSecret(), /^[A-Z2-7]{32}$/);
});

test("recovery codes have independent random values and normalize formatting", () => {
  const codes = createRecoveryCodes();
  assert.equal(new Set(codes).size, 8);
  for (const code of codes) {
    assert.match(recoveryCodeHash(code) ?? "", /^[a-f0-9]{64}$/);
    assert.equal(recoveryCodeHash(code), recoveryCodeHash(code.toUpperCase().replaceAll("-", "")));
  }
  assert.equal(recoveryCodeHash("123456"), null);
});
