import { prisma } from "@/lib/prisma";
import { calculateCharge } from "@/lib/pricingv2";
import { LedgerEntryType } from "@/generated/prisma/enums";
import { updateBalanceCache } from "@/lib/balance";
import { loadCurrentPricingv2 } from "@/lib/load";
import { getUserPassMultiplier } from "@/lib/users";
import { messages } from "@/lib/messages";
import { bytesToBase260 } from "@/lib/base260";
import { getInVenueCount } from '@/lib/users'
import crypto from "crypto";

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

export async function startVisit(userId: number) {
    const user = await prisma.user.findUnique({
        where: {
            id: userId
        }
    });
    if (!user) throw new Error(messages.e400_user);
    await prisma.$transaction(async (tx) => {
        if (!user) throw new Error(messages.e400_user);
        const currentVisit = await tx.visit.findFirst({
            where: {
                userId: userId,
                leftAt: null
            },
            orderBy: {
                enteredAt: "desc"
            }
        });
        if (currentVisit) throw new Error(messages.e400_alreadyInVenue);
        await tx.visit.create({
            data: {
                userId: userId,
                enteredAt: new Date(),
                token: bytesToBase260(crypto.randomBytes(16), true),
            }
        });
    });
    const inVenueCount = await getInVenueCount();
    await prisma.feed.create({
        data: {
            category: "VISIT",
            type: "enter",
            payload: {
                username: user.username,
                nickname: user.nickname,
                time: new Date(),
                inVenueCount: `${inVenueCount.customers}p+${inVenueCount.staffs}s`
            },
        },
    });
}

export async function completeVisit(userId: number) {
    const currentPricing = await loadCurrentPricingv2();
    const user = await prisma.user.findUnique({
        where: {
            id: userId
        }
    });
    let charge = 0;
    if (!user) throw new Error(messages.e400_user);
    await prisma.$transaction(async (tx) => {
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
        if (!visit) throw new Error("No open visit found");
        
        const leftAt = new Date();
        const userPassMultiplier = await getUserPassMultiplier(userId);
        charge = calculateCharge(visit.enteredAt, leftAt, currentPricing.rater).total * (Math.abs(visit.user.chargeMultiplier) ?? 1) * userPassMultiplier;

        const bonusChange = -Math.min(charge, visit.user.bonusBalance);
        const cashChange = -(charge + bonusChange);

        await tx.visit.update({
            where: {
                id: visit.id,
            },
            data: {
                leftAt: leftAt,
                charge: charge,
                ledgerEntry: {
                    create: {
                        userId: userId,
                        cashChange: cashChange,
                        bonusChange: bonusChange,
                        note: "离店扣费",
                        type: LedgerEntryType.VISIT_CHARGE
                    }
                }
            },
        });
    });
    await updateBalanceCache(userId);
    const inVenueCount = await getInVenueCount();
    await prisma.feed.create({
        data: {
            category: "VISIT",
            type: "leave",
            payload: {
                username: user.username,
                nickname: user.nickname,
                charge: charge,
                time: new Date(),
                inVenueCount: `${inVenueCount.customers}p+${inVenueCount.staffs}s`
            },
        },
    });
}
