-- CreateEnum
CREATE TYPE "PaymentOrderType" AS ENUM ('HOTEL_BOOKING', 'DINING_ORDER', 'EVENT_BOOKING');

-- CreateEnum
CREATE TYPE "PaymentTransactionStatus" AS ENUM ('PENDING', 'PAID', 'FAILED');

-- AlterTable
ALTER TABLE "Order" ADD COLUMN     "currency" TEXT NOT NULL DEFAULT 'ETB',
ADD COLUMN     "paidAt" TIMESTAMP(3),
ADD COLUMN     "paymentStatus" "PaymentStatus" NOT NULL DEFAULT 'PENDING',
ADD COLUMN     "serviceCharge" DECIMAL(10,2) NOT NULL DEFAULT 0,
ADD COLUMN     "vatAmount" DECIMAL(10,2) NOT NULL DEFAULT 0;

-- CreateTable
CREATE TABLE "PaymentTransaction" (
    "id" TEXT NOT NULL,
    "txRef" TEXT NOT NULL,
    "orderId" TEXT NOT NULL,
    "orderType" "PaymentOrderType" NOT NULL,
    "amount" DECIMAL(10,2) NOT NULL,
    "currency" TEXT NOT NULL DEFAULT 'ETB',
    "status" "PaymentTransactionStatus" NOT NULL DEFAULT 'PENDING',
    "chapaReference" TEXT,
    "paymentMethod" TEXT,
    "checkoutUrl" TEXT,
    "rawResponse" JSONB,
    "verifiedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "PaymentTransaction_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "PaymentTransaction_txRef_key" ON "PaymentTransaction"("txRef");

-- CreateIndex
CREATE INDEX "PaymentTransaction_orderId_orderType_idx" ON "PaymentTransaction"("orderId", "orderType");

-- CreateIndex
CREATE INDEX "PaymentTransaction_status_idx" ON "PaymentTransaction"("status");

-- CreateIndex
CREATE INDEX "Order_hotelId_paymentStatus_idx" ON "Order"("hotelId", "paymentStatus");
