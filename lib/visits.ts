import { prisma } from "@/lib/prisma";
import { calculateCharge } from "@/lib/pricingv2";
import { LedgerEntryType } from "@/generated/prisma/enums";
import { updateBalanceCache } from "@/lib/balance";
import { loadCurrentPricingv2 } from "@/lib/load";
import { getUserPassMultiplier } from "@/lib/users";

export async function getCurrentVisit(userID: number) {
    return await prisma.visit.findFirst({
        where: {
            userId: userID,
            leftAt: null,
        },
    });
}

export async function getLastVisitDuration(userID: number) {
    const lastVisit = await prisma.visit.findFirst({
        where: {
            userId: userID,
            leftAt: {not: null,
            },
        },
        orderBy: {
            leftAt: "desc",
        },
    });
    if (!lastVisit || !lastVisit.leftAt) return null;
    return lastVisit.leftAt.getTime() - lastVisit.enteredAt.getTime();
}

export async function completeVisit(userId: number): Promise<boolean> {
    const currentPricing = await loadCurrentPricingv2();
    const settled = await prisma.$transaction(async (tx) => {
        const visit = await tx.visit.findFirst({
            where: {
                userId: userId,
                leftAt: null,
            }, orderBy: {
                enteredAt: "desc"
            }, include: {
                user: true
            }
        })
        if (!visit) return false;

        const leftAt = new Date();
        const userPassMultiplier = await getUserPassMultiplier(userId);
        const charge = Math.round(calculateCharge(visit.enteredAt, leftAt, currentPricing.rater).total * (Math.abs(visit.user.chargeMultiplier) ?? 1) * userPassMultiplier);

        const bonusChange = -Math.min(charge, visit.user.bonusBalance);
        const cashChange = -(charge + bonusChange);

        const claim = await tx.visit.updateMany({
            where: {
                id: visit.id,
                leftAt: null,
            },
            data: {
                leftAt: leftAt,
                charge: charge,
            },
        });
        if (claim.count === 0) return false;

        await tx.ledger.create({
            data: {
                userId: userId,
                cashChange: cashChange,
                bonusChange: bonusChange,
                note: "离店扣费",
                type: LedgerEntryType.VISIT_CHARGE,
                visitId: visit.id,
            },
        });
        return true;
    });
    if (settled) {
        await updateBalanceCache(userId);
    }
    return settled;
}
