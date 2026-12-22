import { prisma } from '@/lib/prisma';

export async function GET(
    req: Request, 
    { params }: { params: Promise<{ name: string }> }) {
    const picture = await prisma.picture.findUnique({
        where: { name: (await params).name }
    });
    if (!picture) {
        return new Response('Not Found', { status: 404 });
    }
    return new Response(null, {
        status: 302,
        headers: {
            Location: `${process.env.IMG_SUPPLY_PATH}/${picture.filename}`
        }
    })
}
