CREATE TYPE "Role" AS ENUM ('SUPER_ADMIN', 'ADMIN', 'USER');
CREATE TYPE "PaymentType" AS ENUM ('SIGNAL_50_50', 'FULL_100');
CREATE TYPE "PaymentStatus" AS ENUM ('PENDENTE', 'SINAL_PAGO', 'PAGO_PARCIAL', 'PAGO_TOTAL');
CREATE TYPE "BookingStatus" AS ENUM ('PENDENTE_APROVACAO', 'CONFIRMADO', 'REJEITADO', 'CANCELADO', 'CONCLUIDO');

CREATE TABLE "User" (
  "id" TEXT NOT NULL,
  "username" TEXT NOT NULL,
  "email" TEXT,
  "password" TEXT NOT NULL,
  "name" TEXT NOT NULL,
  "role" "Role" NOT NULL DEFAULT 'USER',
  "isActive" BOOLEAN NOT NULL DEFAULT true,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "User_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "Booking" (
  "id" TEXT NOT NULL,
  "clientName" TEXT NOT NULL,
  "clientPhone" TEXT NOT NULL,
  "clientRG" TEXT,
  "clientCPF" TEXT,
  "clientAddress" TEXT,
  "clientCity" TEXT,
  "clientState" TEXT,
  "clientNeighborhood" TEXT,
  "clientNumber" TEXT,
  "startDate" DATE NOT NULL,
  "endDate" DATE NOT NULL,
  "checkInTime" TEXT NOT NULL DEFAULT '14:00',
  "checkOutTime" TEXT NOT NULL DEFAULT '11:00',
  "totalDays" INTEGER NOT NULL,
  "totalValue" DECIMAL(12,2) NOT NULL DEFAULT 0,
  "dailyValue" DECIMAL(12,2) NOT NULL DEFAULT 0,
  "signalValue" DECIMAL(12,2) NOT NULL DEFAULT 0,
  "paymentType" "PaymentType" NOT NULL DEFAULT 'SIGNAL_50_50',
  "paymentStatus" "PaymentStatus" NOT NULL DEFAULT 'PENDENTE',
  "signalPaymentDate" DATE,
  "remainingPaymentDate" DATE,
  "fullPaymentDate" DATE,
  "contractGenerated" BOOLEAN NOT NULL DEFAULT false,
  "contractGeneratedAt" TIMESTAMP(3),
  "status" "BookingStatus" NOT NULL DEFAULT 'PENDENTE_APROVACAO',
  "rejectionReason" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "Booking_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "Payment" (
  "id" TEXT NOT NULL,
  "bookingId" TEXT NOT NULL,
  "amount" DECIMAL(12,2) NOT NULL,
  "paidAt" DATE NOT NULL,
  "note" TEXT,
  "createdById" TEXT NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "Payment_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "BlockedDay" (
  "id" TEXT NOT NULL,
  "dayOfWeek" INTEGER NOT NULL,
  "isBlocked" BOOLEAN NOT NULL DEFAULT false,
  CONSTRAINT "BlockedDay_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "User_username_key" ON "User"("username");
CREATE UNIQUE INDEX "User_email_key" ON "User"("email");
CREATE INDEX "Booking_startDate_endDate_idx" ON "Booking"("startDate", "endDate");
CREATE INDEX "Booking_status_paymentStatus_idx" ON "Booking"("status", "paymentStatus");
CREATE INDEX "Booking_clientName_idx" ON "Booking"("clientName");
CREATE INDEX "Payment_bookingId_paidAt_idx" ON "Payment"("bookingId", "paidAt");
CREATE UNIQUE INDEX "BlockedDay_dayOfWeek_key" ON "BlockedDay"("dayOfWeek");

ALTER TABLE "Payment" ADD CONSTRAINT "Payment_bookingId_fkey"
  FOREIGN KEY ("bookingId") REFERENCES "Booking"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "Payment" ADD CONSTRAINT "Payment_createdById_fkey"
  FOREIGN KEY ("createdById") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
