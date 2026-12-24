import { prisma } from "@/lib/prisma";
import type { LedgerEntryType } from "@/generated/prisma/enums";
import fs from "fs";
import { bytesToBase260 } from "@/lib/base260";
import crypto from "crypto";
import { updateBalanceCache } from "@/lib/balance";
import path from "path";
import { makeSign } from '@/lib/payment';

const depositDiets = JSON.parse(fs.readFileSync(path.join(process.cwd(), "profiles", "deposit_diets.json"), "utf-8"));

export async function POST(request: Request) {
    const formData = await request.formData();
    const params: Record<string, string> = {};
    for (const [key, value] of formData.entries()) {
        if (typeof value !== "string") {
            return Response.json({ success: false }, { status: 422 });
        }
        params[key] = value;
    }
    const trade_status = formData.get("trade_status");
    const out_trade_no = (formData.get("out_trade_no") as string);
    
    if (trade_status === "TRADE_SUCCESS") {
        const order = await prisma.paymentOrder.findUnique({
            where: {
                orderNo: out_trade_no
            }
        });
        if (!order) {
            return Response.json({ success: false }, { status: 404 });
        }
        if (order.status === 'PAID') {
            return Response.json({ success: false }, { status: 400 });
        }
        const notifySignature = formData.get("sign") as string;
        const expectedSignature = makeSign(params);
        if (notifySignature !== expectedSignature) {
            return Response.json({ success: false }, { status: 401 });
        }
        const { purpose, goodsName } = order;
        await prisma.$transaction(async (tx) => {
            await tx.paymentOrder.update({
                where: {
                    orderNo: out_trade_no
                },
                data: {
                    status: 'PAID',
                    paidAt: new Date()
                }
            });
            if (purpose === 'DEPOSIT') {
                const { cash, bonus, bonusExpires } = depositDiets.find((diet: { name: string; cash: number; bonus: number; bonusExpires?: number }) => diet.name === goodsName) || {};
                await tx.ledger.create({
                    data: {
                        userId: order.userId,
                        cashChange: cash || 0,
                        // 限时赠点记在 BonusUnit 里，不记入永久赠点
                        bonusChange: bonusExpires ? 0 : bonus || 0,
                        type: 'DEPOSIT' as LedgerEntryType,
                        note: `充值: ${goodsName}`,
                        paymentOrderId: order.id,

                        deposit: {
                            create: {
                                userId: order.userId,
                                paymentOrderId: order.id,
                                dietName: goodsName
                            }
                        }
                    }
                });
                if (bonusExpires) {
                    await tx.bonusUnit.create({
                        data: {
                            userId: order.userId,
                            origAmount: bonus,
                            remAmount: bonus,
                            expires: new Date(Date.now() + bonusExpires)
                        }
                    });
                }
            } else {
                await tx.coupon.create({
                    data: {
                        userId: order.userId,
                        goodsName: goodsName,
                        token: bytesToBase260(crypto.randomBytes(16)),
                        amount: order.amount,
                    }
                });
            }
        });
        await updateBalanceCache(order.userId);
        return Response.json({ success: true });
    }
    return Response.json({ success: false }, { status: 400 });
}
