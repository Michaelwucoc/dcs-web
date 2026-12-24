import { generateCaptcha } from '@/lib/captcha';
import { prisma } from "@/lib/prisma";

export async function GET() {
    const captcha = generateCaptcha();
    
    const record = await prisma.captcha.create({
        data: {
            answer: captcha.text,
            expires: new Date(Date.now() + 5 * 60 * 1000) // 5 minutes from now
        }
    });

    return Response.json({
        id: record.id,
        svg: captcha.data
    }, {
        headers: {
            'Cache-Control': 'no-store'
        }
    })
}
