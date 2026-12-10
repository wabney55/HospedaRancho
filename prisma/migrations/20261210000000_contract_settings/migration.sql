CREATE TABLE "ContractSettings" (
  "id" TEXT NOT NULL DEFAULT 'default',
  "name" TEXT NOT NULL,
  "nationality" TEXT NOT NULL,
  "maritalStatus" TEXT NOT NULL,
  "rg" TEXT NOT NULL,
  "cpf" TEXT NOT NULL,
  "address" TEXT NOT NULL,
  "phone" TEXT NOT NULL,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "ContractSettings_pkey" PRIMARY KEY ("id")
);
