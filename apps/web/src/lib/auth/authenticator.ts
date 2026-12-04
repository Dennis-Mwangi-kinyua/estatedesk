import "server-only";
import type { Prisma, UserAuthenticator } from "@prisma/client";
import { decryptSecret, isEncryptedSecret } from "@/lib/crypto/secrets";
import { matchAuthenticatorCounter, recoveryCodeHash } from "./authenticator-code";

export class AuthenticatorRequiredError extends Error {
  constructor(hasCode: boolean) {
    super(hasCode ? "That code is invalid or has already been used." : "Enter your authenticator code or a recovery code.");
    this.name = "AuthenticatorRequiredError";
  }
}

export async function consumeAuthenticatorCode(tx: Prisma.TransactionClient, credential: UserAuthenticator, code: string, now = Date.now()) {
  const recoveryHash = recoveryCodeHash(code);
  if (recoveryHash && credential.recoveryCodeHashes.includes(recoveryHash)) {
    await tx.userAuthenticator.update({
      where: { userId: credential.userId },
      data: { recoveryCodeHashes: { set: credential.recoveryCodeHashes.filter(hash => hash !== recoveryHash) } },
    });
    return true;
  }

  const secret = isEncryptedSecret(credential.secretCiphertext) ? decryptSecret(credential.secretCiphertext) : null;
  const counter = secret ? matchAuthenticatorCounter(secret, code, now) : null;
  if (counter === null || counter <= credential.lastCounter) return false;

  await tx.userAuthenticator.update({ where: { userId: credential.userId }, data: { lastCounter: counter } });
  return true;
}
