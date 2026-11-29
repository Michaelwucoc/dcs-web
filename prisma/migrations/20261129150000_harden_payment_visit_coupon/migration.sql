-- AlterTable
ALTER TABLE "Coupon" ADD COLUMN     "paymentOrderId" INTEGER;

-- CreateIndex
CREATE UNIQUE INDEX "Coupon_paymentOrderId_key" ON "Coupon"("paymentOrderId");

-- CreateIndex
CREATE UNIQUE INDEX "Deposit_userId_manualTimeStamp_key" ON "Deposit"("userId", "manualTimeStamp");

-- AddForeignKey
ALTER TABLE "Coupon" ADD CONSTRAINT "Coupon_paymentOrderId_fkey" FOREIGN KEY ("paymentOrderId") REFERENCES "PaymentOrder"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- Partial unique index: at most one open visit per user (Prisma schema cannot express this)
CREATE UNIQUE INDEX "Visit_userId_open_key" ON "Visit"("userId") WHERE "leftAt" IS NULL;
