CREATE TABLE "UserAuthenticator" (
    "userId" TEXT NOT NULL,
    "secretCiphertext" TEXT NOT NULL,
    "lastCounter" BIGINT NOT NULL,
    "recoveryCodeHashes" TEXT[] NOT NULL,
    CONSTRAINT "UserAuthenticator_pkey" PRIMARY KEY ("userId"),
    CONSTRAINT "UserAuthenticator_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
