import { prisma } from "@/lib/prisma";
import type { Tx } from "@/lib/prisma";
import { LedgerEntryType } from "@/generated/prisma/enums";
import { messages } from "@/lib/messages";

interface Diet {
    name: string;
    availFrom: string | null;
    availTill: string | null;
    cash: number;
    bonus: number;
    bonusExpires?: number;
}

export async function changeBalance(userId: number, cashDelta: number, bonusDelta: number, note: string):
Promise<Response | undefined> {
    const user = await prisma.user.findUnique({
        where: { id: userId }
    });
    if (!user) {
        return Response.json({ success: false, message: messages.e404_userId }, { status: 404 });
    }
    await prisma.ledger.create({
        data: {
            userId: userId,
            cashChange: cashDelta,
            bonusChange: bonusDelta,
            note: note,
            type: LedgerEntryType.MANUAL
        },
    });
    await updateBalanceCache(userId);
}

export async function updateBalanceCache(userId: number) {
    const cash = await prisma.ledger.aggregate({
        where: { userId: userId },
        _sum: {
            cashChange: true,
        },
    });
    const bonusNonexp = await prisma.ledger.aggregate({
        where: { userId: userId },
        _sum: {
            bonusChange: true,
        },
    });
    const expiring = await prisma.bonusUnit.aggregate({
        where: { 
            userId: userId,
            expires: { gt: new Date() } },
        _sum: {
            remAmount: true,
        },
    })
    console.log({
        cash: cash._sum.cashChange,
        cashType: typeof cash._sum.cashChange,
        bonusNonexp: bonusNonexp._sum.bonusChange,
        bonusNonexpType: typeof bonusNonexp._sum.bonusChange,
        expiring: expiring._sum.remAmount,
        expiringType: typeof expiring._sum.remAmount,
    });
    const cashVal = cash._sum.cashChange ?? 0;
    const bonusNonexpVal = bonusNonexp._sum.bonusChange ?? 0;
    const expiringVal = expiring._sum.remAmount ?? 0;
    const data = {
        cashBalance: cashVal,
        bonusBalance: bonusNonexpVal + expiringVal,
        expiringBalance: expiringVal,
        balance: cashVal + bonusNonexpVal + expiringVal,
    };
    console.log('Sending to prisma.user.update:', data);
    await prisma.user.update({
        where: { id: userId },
        data: data
    });
}

export async function deductBalance(
    tx: Tx, userId: number, amount: number, note: string, type: LedgerEntryType
): Promise<number | null> { // returns ledger entry ID
    const now = new Date();
    const user = await tx.user.findUnique({
        where: { id: userId }
    });
    if (!user) {
        throw new Error("User not found");
    }
    const bonusUnits = await tx.bonusUnit.findMany({
        where: {
            userId: userId,
            expires: { gt: now }
        },
        orderBy: {
            expires: 'asc'
        }
    });
    let outstanding = amount;
    for (const unit of bonusUnits) {
        if (outstanding <= 0) break;
        const deduct = Math.min(unit.remAmount, outstanding);
        await tx.bonusUnit.update({
            where: { id: unit.id },
            data: { remAmount: unit.remAmount - deduct }
        });
        outstanding -= deduct;
    }
    if (outstanding > 0) {
        const bonusNonexpDeduct = Math.min(user.bonusBalance, outstanding);
        const cashDeduct = outstanding - bonusNonexpDeduct;
        const ledgerEntry = await tx.ledger.create({
            data: {
                userId: userId,
                cashChange: -cashDeduct,
                bonusChange: -bonusNonexpDeduct,
                note: note,
                type: type
            }
        });
        return ledgerEntry.id;
    }
    return null; // if no deduction was needed
}

export async function createDeposit(userId: number, diet: Diet, manualTimeStamp: string | null){
    await prisma.$transaction(async (tx) => {
        if (diet.bonusExpires) {
            await tx.ledger.create({
                data: {
                    userId,
                    cashChange: diet.cash,
                    bonusChange: 0,
                    type: "DEPOSIT",
                    note: `Diet: ${diet.name}, time: ${new Date().toISOString()}`,
                    deposit: {
                        create: {
                            userId,
                            dietName: diet.name,
                            manualTimeStamp: manualTimeStamp || new Date().toISOString()
                        }
                    }
                }
            });
            await tx.bonusUnit.create({
                data: {
                    userId,
                    origAmount: diet.bonus,
                    remAmount: diet.bonus,
                    expires: new Date(Date.now() + diet.bonusExpires)
                }
            });
        } else {
            await tx.ledger.create({
                data: {
                    userId,
                    cashChange: diet.cash,
                    bonusChange: diet.bonus,
                    type: "DEPOSIT",
                    note: `Diet: ${diet.name}, time: ${new Date().toISOString()}`,
                    deposit: {
                        create: {
                            userId,
                            dietName: diet.name,
                            manualTimeStamp: manualTimeStamp || new Date().toISOString()
                        }
                    }
                }
            });
        }
    });
    await updateBalanceCache(userId);
}
