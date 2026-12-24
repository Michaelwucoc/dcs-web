// 补救：在线支付的限时赠点此前被记成了永久赠点。
// 把还没用掉的部分从永久赠点转为 BonusUnit，有效期从支付时间起算；总余额不变。
// 预览：npx tsx prisma/fixExpiringBonus.ts
// 执行：npx tsx prisma/fixExpiringBonus.ts --apply
import fs from "fs";
import path from "path";
import { prisma } from "../lib/prisma";
import { updateBalanceCache } from "../lib/balance";

const depositDiets: { name: string; bonus: number; bonusExpires?: number }[] =
    JSON.parse(fs.readFileSync(path.join(process.cwd(), "profiles", "deposit_diets.json"), "utf-8"));

async function main() {
    const apply = process.argv.includes("--apply");
    const expiringDiets = depositDiets.filter(diet => diet.bonusExpires);
    // 修复过的记录带有 bonusUnitId，重复执行不会再处理
    const deposits = await prisma.deposit.findMany({
        where: {
            bonusUnitId: null,
            dietName: { in: expiringDiets.map(diet => diet.name) },
            ledgerEntry: { paymentOrderId: { not: null }, bonusChange: { gt: 0 } },
        },
        include: { ledgerEntry: true },
        orderBy: { createdAt: "asc" },
    });
    console.log(`待处理 ${deposits.length} 笔`);

    for (const userId of new Set(deposits.map(deposit => deposit.userId))) {
        const units = deposits.filter(deposit => deposit.userId === userId).map(deposit => ({
            deposit,
            rem: deposit.ledgerEntry.bonusChange,
        }));
        // 按限时赠点本应优先扣除的顺序，扣掉支付之后的离店消费
        const charges = await prisma.ledger.findMany({
            where: { userId, type: "VISIT_CHARGE", createdAt: { gte: units[0].deposit.createdAt } },
            orderBy: { createdAt: "asc" },
        });
        for (const charge of charges) {
            let outstanding = -(charge.cashChange + charge.bonusChange);
            for (const unit of units) {
                if (outstanding <= 0 || unit.deposit.createdAt > charge.createdAt) break;
                const deduct = Math.min(unit.rem, outstanding);
                unit.rem -= deduct;
                outstanding -= deduct;
            }
        }
        // 转出的数额不超过现有的永久赠点（店员可能手动扣过）
        const sum = await prisma.ledger.aggregate({ where: { userId }, _sum: { bonusChange: true } });
        let available = Math.max(0, sum._sum.bonusChange ?? 0);

        for (const { deposit, rem } of units) {
            const amount = Math.min(rem, available);
            available -= amount;
            const diet = expiringDiets.find(diet => diet.name === deposit.dietName)!;
            const expires = new Date(deposit.createdAt.getTime() + diet.bonusExpires!);
            console.log(`用户 ${userId}，充值记录 ${deposit.id}（${deposit.dietName}）：赠 ${deposit.ledgerEntry.bonusChange}，转为限时 ${amount}，到期 ${expires.toISOString()}`);
            if (!apply) continue;
            await prisma.$transaction(async (tx) => {
                const unit = await tx.bonusUnit.create({
                    data: { userId, origAmount: deposit.ledgerEntry.bonusChange, remAmount: amount, expires },
                });
                await tx.deposit.update({ where: { id: deposit.id }, data: { bonusUnitId: unit.id } });
                if (amount > 0) {
                    await tx.ledger.create({
                        data: { userId, bonusChange: -amount, type: "MANUAL", note: `限时赠点有效期修正，充值记录 ${deposit.id}` },
                    });
                }
            });
        }
        if (apply) await updateBalanceCache(userId);
    }
    if (!apply) console.log("以上为预览，加 --apply 执行");
}

main()
    .finally(() => prisma.$disconnect());
