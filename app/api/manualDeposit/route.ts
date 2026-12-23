import { prisma } from "@/lib/prisma"
import { messages } from "@/lib/messages"
import { createDeposit } from "@/lib/balance"
import { requireStaff } from "@/lib/auth"
import fs from 'fs'
import path from 'path'
interface Diet {
    name: string;
    availFrom: string | null;
    availTill: string | null;
    cash: number;
    bonus: number;
    bonusExpires?: number;
}
const DEPOSIT_DIETS: Diet[] = JSON.parse(fs.readFileSync(path.join(process.cwd(), 'profiles', 'deposit_diets.json'), 'utf-8'));

export async function POST(req: Request) {
    if (!(await requireStaff()))
        return Response.json({ error: messages.e403_requireStaff }, { status: 403 });
    const { userId, dietName, manualTimeStamp } = await req.json()
    // 同用户同时间戳视为重复处理
    const existingDeposit = await prisma.deposit.findFirst({
        where: {
            userId,
            manualTimeStamp
        }
    })
    if (existingDeposit) {
        return Response.json({ error: messages.e409_manualDeposit }, { status: 409 })
    }
    await createDeposit(userId, DEPOSIT_DIETS.find(diet => diet.name === dietName)!, manualTimeStamp);
    return Response.json({ success: true }, { status: 200 })
}
