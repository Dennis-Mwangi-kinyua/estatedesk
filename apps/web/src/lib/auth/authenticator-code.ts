import { createHash, createHmac, randomBytes, timingSafeEqual } from "node:crypto";

const alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
const periodMs = 30_000;

export function createAuthenticatorSecret() {
  const bits = Array.from(randomBytes(20), byte => byte.toString(2).padStart(8, "0")).join("");
  return (bits.match(/.{5}/g) ?? []).map(chunk => alphabet[parseInt(chunk, 2)]).join("");
}

function codeForCounter(secret: string, counter: bigint) {
  const bits = Array.from(secret, character => alphabet.indexOf(character).toString(2).padStart(5, "0")).join("");
  const key = Buffer.from((bits.match(/.{8}/g) ?? []).map(chunk => parseInt(chunk, 2)));
  const message = Buffer.alloc(8);
  message.writeBigUInt64BE(counter);
  const digest = createHmac("sha1", key).update(message).digest();
  const offset = digest[digest.length - 1] & 15;
  return ((digest.readUInt32BE(offset) & 0x7fffffff) % 1_000_000).toString().padStart(6, "0");
}

export function matchAuthenticatorCounter(secret: string, code: string, now = Date.now()) {
  if (!/^[A-Z2-7]{32}$/.test(secret) || !/^\d{6}$/.test(code)) return null;
  const current = Math.floor(now / periodMs);
  const input = Buffer.from(code);
  for (const counter of [current, current - 1, current + 1]) {
    if (counter >= 0 && timingSafeEqual(input, Buffer.from(codeForCounter(secret, BigInt(counter))))) return BigInt(counter);
  }
  return null;
}

export function createRecoveryCodes() {
  return Array.from({ length: 8 }, () => randomBytes(12).toString("hex").match(/.{6}/g)!.join("-"));
}

export function recoveryCodeHash(input: string) {
  const code = input.toLowerCase().replaceAll("-", "");
  return /^[a-f0-9]{24}$/.test(code) ? createHash("sha256").update(code).digest("hex") : null;
}
