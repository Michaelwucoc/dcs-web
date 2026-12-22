import { writeFile } from 'fs/promises';
import path from 'path';
import { createHash } from 'crypto';
import sharp from 'sharp';
import { requireStaff } from '@/lib/auth';
import { messages } from '@/lib/messages';
import { prisma } from '@/lib/prisma'; 

export async function POST(req: Request) {
    const staff = await requireStaff();
    if (!staff)
        return new Response(JSON.stringify({ error: messages.e403_requireStaff }), { status: 401 });

    const data = await req.formData();
    const file = data.get('image');
    const name = data.get('name');
    if (!name || typeof name !== 'string' || !name.trim())
        return Response.json({ error: messages.e400_missing }, { status: 400 });
    if (!file || !(file instanceof File))
        return Response.json({ error: messages.e400_file }, { status: 400 });
    if (file.size > 8388608)
        return Response.json({ error: messages.e413_image }, { status: 413 });

    const buffer = await sharp(await file.arrayBuffer()).webp().toBuffer();
    const hash = createHash('md5').update(buffer).digest('hex');
    const realFilename = `uploads/${hash}.webp`;
    await writeFile(path.join(process.env.IMG_UPLOAD_PATH || './public', realFilename), buffer);
    await prisma.picture.create({
        data: {
            filename: realFilename,
            name: name,
            uploadedBy: staff.id,
        },
    });
    return Response.json({ filename: realFilename });
}
