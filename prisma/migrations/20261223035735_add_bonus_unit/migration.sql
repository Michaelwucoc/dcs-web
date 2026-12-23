/*
  Warnings:

  - A unique constraint covering the columns `[bonusUnitId]` on the table `Deposit` will be added. If there are existing duplicate values, this will fail.

*/
-- AlterTable
ALTER TABLE "Deposit" ADD COLUMN     "bonusUnitId" INTEGER;

-- CreateTable
CREATE TABLE "BonusUnit" (
    "id" SERIAL NOT NULL,
    "userId" INTEGER NOT NULL,
    "origAmount" INTEGER NOT NULL,
    "remAmount" INTEGER NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "expires" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "BonusUnit_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "Deposit_bonusUnitId_key" ON "Deposit"("bonusUnitId");

-- AddForeignKey
ALTER TABLE "Deposit" ADD CONSTRAINT "Deposit_bonusUnitId_fkey" FOREIGN KEY ("bonusUnitId") REFERENCES "BonusUnit"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "BonusUnit" ADD CONSTRAINT "BonusUnit_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
