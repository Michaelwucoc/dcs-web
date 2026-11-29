import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";
import { getCurrentVisit } from "@/lib/visits";
import { loadCurrentPricing } from "@/lib/load";
import { messages } from "@/lib/messages";
import { bytesToBase260 } from "@/lib/base260";
import crypto from "crypto";

export async function POST(request: Request) {
    const user = await getCurrentUser();
    if (!user) {
        return Response.json({ success: false, error: messages.e401 }, { status: 401 });
    }

    const currentVisit = await getCurrentVisit(user.id);
    if (currentVisit) {
        return Response.json({ success: false, error: messages.e400_alreadyInVenue }, { status: 400 });
    }

    const { admissionBalance } = loadCurrentPricing();
    if (user.balance < admissionBalance && user.chargeMultiplier !== 0) {
        return Response.json({ success: false, error: messages.e402_enter }, { status: 402 });
    }

    try {
        const entered = await prisma.$transaction(async (tx) => {
            const currentVisit = await tx.visit.findFirst({
                where: {
                    userId: user.id,
                    leftAt: null },
                orderBy: { enteredAt: "desc" }
            });
            if (currentVisit) return false;
            await tx.visit.create({
                data: {
                    userId: user.id,
                    enteredAt: new Date(),
                    token: bytesToBase260(crypto.randomBytes(16), true),
                },
            });
            return true;
        });
        if (!entered) {
            return Response.json({ success: false, error: messages.e400_alreadyInVenue }, { status: 400 });
        }
    } catch (error: any) {
        if (error?.code === "P2002") {
            return Response.json({ success: false, error: messages.e400_alreadyInVenue }, { status: 400 });
        }
        throw error;
    }
    return Response.json({ success: true });
}
