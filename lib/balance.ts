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
            expires: { gt: new Date() },
            remAmount: { gt: 0 },
        },
        _sum: {
            remAmount: true,
        },
    });
    const soonestExpiring = await prisma.bonusUnit.findFirst({
        where: {
            userId: userId,
            expires: { gt: new Date() },
            remAmount: { gt: 0 },
        },
        orderBy: {
            expires: 'asc'
        }
    });
    await prisma.user.update({
        where: { id: userId },
        data: {
            cashBalance: cash._sum.cashChange ?? 0,
            bonusBalance: (bonusNonexp._sum.bonusChange ?? 0) + (expiring._sum.remAmount ?? 0),
            expiringBalance: expiring._sum.remAmount ?? 0,
            balance: (cash._sum.cashChange ?? 0) + (bonusNonexp._sum.bonusChange ?? 0) + (expiring._sum.remAmount ?? 0),
            balanceCacheStales: soonestExpiring?.expires ?? null
        }
    });
}

export async function getBalance(userId: number): Promise<{
    cash: number,
    bonus: number,
    bonusNonexp: number,
    permanent: number,
    expiring: number,
    total: number,
}> {
    const user = await prisma.user.findUnique({
        where: { id: userId }
    });
    if (!user)
        throw new Error("User not found");
    if (user.balanceCacheStales && user.balanceCacheStales < new Date())
        await updateBalanceCache(userId);
    const refreshedUser = await prisma.user.findUnique({
        where: { id: userId }
    });
    if (!refreshedUser)
        throw new Error("User not found");
    return {
        cash: refreshedUser.cashBalance,
        bonus: refreshedUser.bonusBalance,
        bonusNonexp: refreshedUser.bonusBalance - refreshedUser.expiringBalance,
        permanent: refreshedUser.balance - refreshedUser.expiringBalance,
        expiring: refreshedUser.expiringBalance,
        total: refreshedUser.balance,
    };
}

export async function getFutureBalance(userId: number, futureDate: Date): Promise<{
    cash: number,
    bonus: number,
    bonusNonexp: number,
    permanent: number,
    expiring: number,
    total: number,
}> {
    const user = await prisma.user.findUnique({
        where: { id: userId }
    });
    if (!user) {
        throw new Error("User not found");
    }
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
            expires: { gt: futureDate },
            remAmount: { gt: 0 },
        },
        _sum: {
            remAmount: true,
        },
    });
    return {
        cash: cash._sum.cashChange ?? 0,
        bonus: (bonusNonexp._sum.bonusChange ?? 0) + (expiring._sum.remAmount ?? 0),
        permanent: (cash._sum.cashChange ?? 0) + (bonusNonexp._sum.bonusChange ?? 0),
        bonusNonexp: bonusNonexp._sum.bonusChange ?? 0,
        expiring: expiring._sum.remAmount ?? 0,
        total: (cash._sum.cashChange ?? 0) + (bonusNonexp._sum.bonusChange ?? 0) + (expiring._sum.remAmount ?? 0)
    };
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
    const balance = await getBalance(userId);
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
        const bonusNonexpDeduct = Math.min((balance.bonusNonexp), outstanding);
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
