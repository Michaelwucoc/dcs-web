import fs from "fs"
import path from "path"
import { initiatePayment } from "@/lib/payment"
import { prisma } from "@/lib/prisma"
import { messages } from "@/lib/messages"

// 券商品的服务端价目表（分）；命中时忽略客户端 amount
const COUPON_PRICES: Record<string, number> = JSON.parse(fs.readFileSync(path.join(process.cwd(), "profiles", "coupon_goods.json"), "utf-8"));

export async function POST(request: Request) {
    const body = await request.json();
    const { userId, goodsName, bank, returnUrl } = body;
    if (!Number.isInteger(userId) || userId <= 0) {
        return Response.json({ error: messages.e400 }, { status: 400 });
    }
    if (typeof goodsName !== "string" || !goodsName || goodsName.length > 100) {
        return Response.json({ error: messages.e400 }, { status: 400 });
    }
    const fixed = COUPON_PRICES[goodsName];
    const amount = Number.isInteger(fixed) ? fixed : body.amount;
    if (!Number.isInteger(amount) || amount < 1 || amount > 1000000) {
        return Response.json({ error: messages.e400 }, { status: 400 });
    }
    if (typeof bank !== "string" || !bank) {
        return Response.json({ error: messages.e400 }, { status: 400 });
    }
    const user = await prisma.user.findUnique({ where: { id: userId } });
    if (!user) {
        return Response.json({ error: "用户不存在" }, { status: 404 });
    }
    const result = await initiatePayment({
        userId,
        amount,
        purpose: "OTHER",
        bank,
        goodsName,
        returnUrl: returnUrl || `${process.env.NEXT_PUBLIC_BASE_URL}/paytest`
    });
    if (result.success) {
        return Response.json({ orderNo: result.orderNo, amount });
    } else {
        return Response.json({ error: "内部错误" }, { status: 500 });
    }
}
