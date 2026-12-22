'use server';
import ManageNavigation from "@/components/ManageNavigation";
import PictureUploadPanel from "@/components/PictureUploadPanel";
import { prisma } from '@/lib/prisma';
import Link from "next/link";

export default async function PicturesPage() {
    const pictures = await prisma.picture.findMany();
    return (
        <main>
            <ManageNavigation buttonLogout={false}/>
            <h2>图片管理</h2>
            <PictureUploadPanel />
            <ul>
                {pictures.map(picture => (
                    <li key={picture.id}>
                        <Link href={`/picture/${picture.name}`}>
                            {picture.name}
                        </Link>
                    </li>
                ))}
            </ul>
        </main>
    );
}
