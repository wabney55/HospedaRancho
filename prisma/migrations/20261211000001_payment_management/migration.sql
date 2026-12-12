CREATE TYPE "PaymentRecordStatus" AS ENUM ('RECEBIDO', 'CANCELADO');

ALTER TABLE "Payment"
ADD COLUMN "status" "PaymentRecordStatus" NOT NULL DEFAULT 'RECEBIDO',
ADD COLUMN "canceledAt" TIMESTAMP(3);

CREATE INDEX "Payment_status_paidAt_idx" ON "Payment"("status", "paidAt");

