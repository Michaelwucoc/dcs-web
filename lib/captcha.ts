import { prisma } from "@/lib/prisma";

export async function verifyCaptcha(
    id: string,
    answer: string
): Promise<boolean> {
    const result = await prisma.captcha.deleteMany({
        where: {
            id,
            answer,
            expires: {
                gt: new Date()
            }
        }
    });
    return result.count > 0;
}
