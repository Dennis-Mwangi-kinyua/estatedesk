CREATE TABLE "BankPaymentException" (
  "id" TEXT NOT NULL,
  "orgId" TEXT NOT NULL,
  "transactionRef" TEXT NOT NULL,
  "amount" DECIMAL(12,2) NOT NULL,
  "statementDate" TIMESTAMP(3) NOT NULL,
  "payerName" TEXT NOT NULL,
  "sourceLine" INTEGER NOT NULL,
  "reason" TEXT NOT NULL,
  "ownerUserId" TEXT NOT NULL,
  "paymentId" TEXT,
  "resolvedAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "BankPaymentException_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "BankPaymentException_orgId_fkey" FOREIGN KEY ("orgId") REFERENCES "Organization"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "BankPaymentException_statement_row_key"
  ON "BankPaymentException"("orgId", "transactionRef", "amount", "statementDate");
CREATE INDEX "BankPaymentException_orgId_resolvedAt_createdAt_idx"
  ON "BankPaymentException"("orgId", "resolvedAt", "createdAt");
CREATE UNIQUE INDEX "BankPaymentException_paymentId_key" ON "BankPaymentException"("paymentId");
