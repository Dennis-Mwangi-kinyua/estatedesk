-- AlterTable
ALTER TABLE "VacancyInquiry" ADD COLUMN     "convertedLeaseId" TEXT,
ADD COLUMN     "convertedTenantId" TEXT,
ADD COLUMN     "viewingAssigneeId" TEXT,
ADD COLUMN     "viewingAt" TIMESTAMP(3);

-- CreateTable
CREATE TABLE "DemoCommunication" (
    "id" TEXT NOT NULL,
    "leadId" TEXT NOT NULL,
    "dedupeKey" TEXT NOT NULL,
    "recipient" TEXT NOT NULL,
    "subject" TEXT NOT NULL,
    "body" TEXT NOT NULL,
    "expectedDemoAt" TIMESTAMP(3),
    "trialOrgId" TEXT,
    "trialEndsAt" TIMESTAMP(3),
    "scheduledAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "lockedAt" TIMESTAMP(3),
    "attempts" INTEGER NOT NULL DEFAULT 0,
    "status" TEXT NOT NULL DEFAULT 'QUEUED',
    "sentAt" TIMESTAMP(3),

    CONSTRAINT "DemoCommunication_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "DemoCommunication_dedupeKey_key" ON "DemoCommunication"("dedupeKey");

-- CreateIndex
CREATE INDEX "DemoCommunication_status_scheduledAt_idx" ON "DemoCommunication"("status", "scheduledAt");

-- CreateIndex
CREATE INDEX "DemoCommunication_leadId_idx" ON "DemoCommunication"("leadId");

-- CreateIndex
CREATE INDEX "VacancyInquiry_viewingAssigneeId_idx" ON "VacancyInquiry"("viewingAssigneeId");

-- CreateIndex
CREATE INDEX "VacancyInquiry_convertedTenantId_idx" ON "VacancyInquiry"("convertedTenantId");

-- CreateIndex
CREATE INDEX "VacancyInquiry_convertedLeaseId_idx" ON "VacancyInquiry"("convertedLeaseId");

-- AddForeignKey
ALTER TABLE "VacancyInquiry" ADD CONSTRAINT "VacancyInquiry_viewingAssigneeId_fkey" FOREIGN KEY ("viewingAssigneeId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "VacancyInquiry" ADD CONSTRAINT "VacancyInquiry_convertedTenantId_fkey" FOREIGN KEY ("convertedTenantId") REFERENCES "Tenant"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "VacancyInquiry" ADD CONSTRAINT "VacancyInquiry_convertedLeaseId_fkey" FOREIGN KEY ("convertedLeaseId") REFERENCES "Lease"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DemoCommunication" ADD CONSTRAINT "DemoCommunication_leadId_fkey" FOREIGN KEY ("leadId") REFERENCES "OnboardingRequest"("id") ON DELETE CASCADE ON UPDATE CASCADE;

