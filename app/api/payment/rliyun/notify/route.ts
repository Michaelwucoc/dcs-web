import { prisma } from "@/lib/prisma";
import type { LedgerEntryType } from "@/generated/prisma/enums";
import fs from "fs";
import { bytesToBase260 } from "@/lib/base260";
import crypto from "crypto";
import { updateBalanceCache } from "@/lib/balance";
import { makeSign } from "@/lib/payment";
import path from "path";

const depositDiets = JSON.parse(fs.readFileSync(path.join(process.cwd(), "profiles", "deposit_diets.json"), "utf-8"));

function plain(body: "success" | "fail") {
    return new Response(body, {
        status: 200,
        headers: { "Content-Type": "text/plain" },
    });
}

function signMatches(params: Record<string, string>, provided: string) {
    const expected = makeSign(params);
    const expectedBuf = Buffer.from(expected, "utf8");
    const providedBuf = Buffer.from(provided, "utf8");
    if (expectedBuf.length !== providedBuf.length) return false;
    return crypto.timingSafeEqual(expectedBuf, providedBuf);
}

export async function POST(request: Request) {
    let outTradeNo = "";
    try {
        const formData = await request.formData();
        const params: Record<string, string> = {};
        for (const [key, value] of formData.entries()) {
            params[key] = typeof value === "string" ? value : value.name;
        }

        const sign = params.sign;
        if (!sign || !signMatches(params, sign)) {
            return plain("fail");
        }
        if (params.pid !== process.env.MERCHANT_ID) {
            return plain("fail");
        }

        outTradeNo = params.out_trade_no;
        if (!outTradeNo) {
            return plain("fail");
        }
        if (params.trade_status !== "TRADE_SUCCESS") {
            return plain("fail");
        }

        const order = await prisma.paymentOrder.findUnique({
            where: { orderNo: outTradeNo },
        });
        if (!order) {
            return plain("fail");
        }

        const paidFen = Math.round(Number(params.money) * 100);
        if (!(paidFen >= Math.floor(order.amount * 0.98))) {
            return plain("fail");
        }
        if (!(paidFen <= order.amount * 1.05 + 100)) {
            return plain("fail");
        }

        const { purpose, goodsName } = order;
        const credited = await prisma.$transaction(async (tx) => {
            const claim = await tx.paymentOrder.updateMany({
                where: { orderNo: outTradeNo, status: "PENDING" },
                data: { status: "PAID", paidAt: new Date() },
            });
            if (claim.count === 0) {
                return false;
            }
            if (purpose === "DEPOSIT") {
                const { cash, bonus } = depositDiets.find((diet: { name: string; cash: number; bonus: number }) => diet.name === goodsName) || {};
                await tx.ledger.create({
                    data: {
                        userId: order.userId,
                        cashChange: cash || 0,
                        bonusChange: bonus || 0,
                        type: "DEPOSIT" as LedgerEntryType,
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
            } else {
                await tx.coupon.create({
                    data: {
                        userId: order.userId,
                        goodsName: goodsName,
                        token: bytesToBase260(crypto.randomBytes(16)),
                        amount: order.amount,
                        paymentOrderId: order.id,
                    }
                });
            }
            return true;
        });

        if (credited) {
            await updateBalanceCache(order.userId);
        }
        return plain("success");
    } catch (error) {
        // If the order already reached PAID, tell the provider to stop retrying.
        try {
            const order = outTradeNo ? await prisma.paymentOrder.findUnique({ where: { orderNo: outTradeNo } }) : null;
            if (order?.status === "PAID") {
                return plain("success");
            }
        } catch {
            // fall through to fail
        }
        return plain("fail");
    }
}
