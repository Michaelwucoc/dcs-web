import { prisma } from "@/lib/prisma"
import { requireStaff } from "@/lib/auth"
import { messages } from "@/lib/messages"
import fs from 'fs'
import path from 'path'
interface Diet {
    name: string;
    availFrom: string | null;
    availTill: string | null;
    cash: number;
    bonus: number;
}
const DEPOSIT_DIETS: Diet[] = JSON.parse(fs.readFileSync(path.join(process.cwd(), 'profiles', 'deposit_diets.json'), 'utf-8'));

export async function POST(req: Request) {
    const staff = await requireStaff()
    if (!staff) {
        return Response.json({ error: messages.e403_requireStaff }, { status: 403 })
    }

    const { userId, dietName, manualTimeStamp } = await req.json()
    if (!Number.isInteger(userId) || userId <= 0) {
        return Response.json({ error: messages.e400 }, { status: 400 })
    }
    if (typeof dietName !== 'string' || !dietName || !DEPOSIT_DIETS.some(diet => diet.name === dietName)) {
        return Response.json({ error: messages.e400 }, { status: 400 })
    }
    if (typeof manualTimeStamp !== 'string' || !manualTimeStamp) {
        return Response.json({ error: messages.e400 }, { status: 400 })
    }

    const diet = DEPOSIT_DIETS.find(diet => diet.name === dietName)!
    try {
        // 同用户同时间戳视为重复处理；唯一约束保证并发下也只成功一次
        await prisma.$transaction(async (tx) => {
            await tx.ledger.create({
                data: {
                    userId,
                    cashChange: diet.cash,
                    bonusChange: diet.bonus,
                    type: "DEPOSIT",
                    note: `Diet: ${dietName}, time: ${manualTimeStamp}`,

                    deposit: {
                        create: {
                            userId,
                            dietName,
                            manualTimeStamp
                        }
                    }
                }
            })
        })
    } catch (error: any) {
        if (error?.code === 'P2002') {
            return Response.json({ error: messages.e400_manualDeposit }, { status: 400 })
        }
        throw error
    }

    try {
        const sumResult = await prisma.ledger.aggregate({
            where: { userId: userId },
            _sum: {
                cashChange: true,
                bonusChange: true,
            },
        });
        await prisma.user.update({
            where: { id: userId },
            data: {
                cashBalance: sumResult._sum.cashChange ?? 0,
                bonusBalance: sumResult._sum.bonusChange ?? 0,
                balance: (sumResult._sum.cashChange ?? 0) + (sumResult._sum.bonusChange ?? 0)
            }
        });
    } catch {
        // 余额缓存稍后可重建，不影响本次入账
    }
    return Response.json({ success: true }, { status: 200 })
}
