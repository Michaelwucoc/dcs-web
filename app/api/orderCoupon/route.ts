import { initiatePayment } from "@/lib/payment"
import { prisma } from "@/lib/prisma"
import { messages } from "@/lib/messages"

export async function POST(request: Request) {
    const { userId, amount, goodsName, bank, returnUrl } = await request.json();
    if (!Number.isInteger(userId) || userId <= 0) {
        return Response.json({ error: messages.e400 }, { status: 400 });
    }
    if (!Number.isInteger(amount) || amount < 1 || amount > 1000000) {
        return Response.json({ error: messages.e400 }, { status: 400 });
    }
    if (typeof goodsName !== "string" || !goodsName || goodsName.length > 100) {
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
        return Response.json({ orderNo: result.orderNo });
    } else {
        return Response.json({ error: "内部错误" }, { status: 500 });
    }
}
