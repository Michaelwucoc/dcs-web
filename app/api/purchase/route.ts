import { getCurrentUser } from "@/lib/auth";
import { messages } from "@/lib/messages";
import { loadGoods } from "@/lib/load";
import { prisma } from "@/lib/prisma";
import { LedgerEntryType } from "@/generated/prisma/enums";
import { updateBalanceCache } from "@/lib/balance";

class InsufficientCash extends Error {}

export async function POST(request: Request) {
    const { goodsName, amount } = await request.json();
    const currentUser = await getCurrentUser();
    if (!currentUser) {
        return Response.json({ error: messages.e401 }, { status: 401 });
    }
    if (typeof goodsName !== "string" || !Number.isInteger(amount) || amount <= 0) {
        return Response.json({ error: messages.e400 }, { status: 400 });
    }
    const userId = currentUser.id;
    const goods = loadGoods().find(g => g.name === goodsName);
    if (!goods) {
        return Response.json({ error: messages.e404_goods }, { status: 404 });
    }
    const total = Math.round((goods.price ?? 0) * amount);
    try {
        await prisma.$transaction(async (tx) => {
            // 原子扣款：余额不足时不会更新任何行
            const res = await tx.user.updateMany({
                where: total === 0 ? { id: userId } : { id: userId, cashBalance: { gte: total } },
                data: { cashBalance: { decrement: total } },
            });
            if (res.count === 0) {
                throw new InsufficientCash();
            }
            const purchase = await tx.purchase.create({
                data: {
                    userId: userId,
                    goodsName: goods.name,
                    amount: amount,
                }
            })
            await tx.ledger.create({
                data: {
                    userId: userId,
                    cashChange: -total,
                    note: `购买 ${goods.dispName} ×${amount}`,
                    type: LedgerEntryType.SHOP,
                    purchaseId: purchase.id,
                }
            })
        })
    } catch (error) {
        if (error instanceof InsufficientCash) {
            return Response.json({ error: messages.e402_notEnoughCash }, { status: 402 });
        }
        throw error;
    }
    await updateBalanceCache(currentUser.id);
    return Response.json({ success: true });
}
