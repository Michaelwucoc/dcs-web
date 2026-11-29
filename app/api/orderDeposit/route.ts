import { initiatePayment } from "@/lib/payment"
import { getUserAvailDepositDiets } from "@/lib/users";
import { prisma } from "@/lib/prisma";

export async function POST(request: Request) {
    const { userId, dietName, bank } = await request.json();
    if (!Number.isInteger(userId) || userId <= 0) {
        return Response.json({ error: "请求参数错误" }, { status: 400 });
    }
    const user = await prisma.user.findUnique({ where: { id: userId } });
    if (!user) {
        return Response.json({ error: "用户不存在" }, { status: 404 });
    }
    const diets = await getUserAvailDepositDiets(userId);
    const diet = diets.find((d: { name: string }) => d.name === dietName);
    if (!diet) {
        return new Response(JSON.stringify({ error: "Diet not found" }), { status: 404 });
    }

    const result = await initiatePayment({
        userId,
        amount: diet.cash,
        purpose: 'DEPOSIT',
        goodsName: dietName,
        bank,
        returnUrl: `${process.env.NEXT_PUBLIC_BASE_URL}/dashboard`,
    });
    if (result.success) {
        return Response.json({ orderNo: result.orderNo });
    } else {
        return Response.json({ error: "内部错误" }, { status: 500 });
    }
}
