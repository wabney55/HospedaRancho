CREATE TABLE "ReceiptSettings" (
  "id" TEXT NOT NULL DEFAULT 'default',
  "signatureData" TEXT,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "ReceiptSettings_pkey" PRIMARY KEY ("id")
);
