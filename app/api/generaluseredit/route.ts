import { prisma } from "@/lib/prisma";
import { requireAdmin, requireStaff, getCurrentUser } from "@/lib/auth";
import { messages } from "@/lib/messages";

const ROLES = ["CUSTOMER", "STAFF", "ADMIN"];

export async function POST(request: Request) {
    const { userId, role, chargeMultiplier, nickname, avatar } = await request.json();

    const currentUser = await getCurrentUser();
    if (!currentUser) {
        return new Response(JSON.stringify({ success: false, error: messages.e401 }), { status: 401 });
    }
    if (!Number.isInteger(userId) || userId <= 0) {
        return new Response(JSON.stringify({ success: false, error: messages.e400 }), { status: 400 });
    }

    const staff = await requireStaff();
    if (!staff) {
        if (currentUser.id !== userId) {
            return new Response(JSON.stringify({ success: false, error: messages.e403_otherUser }), { status: 403 });
        }
        if (chargeMultiplier !== undefined) {
            return new Response(JSON.stringify({ success: false, error: messages.e403_requireStaff }), { status: 403 });
        }
        if (role !== undefined) {
            return new Response(JSON.stringify({ success: false, error: messages.e403_requireStaff }), { status: 403 });
        }
    }

    const admin = await requireAdmin();
    if (role !== undefined && !admin) {
        return new Response(JSON.stringify({ success: false, error: messages.e403_requireAdmin }), { status: 403 });
    }

    if (role !== undefined && !ROLES.includes(role)) {
        return new Response(JSON.stringify({ success: false, error: messages.e400 }), { status: 400 });
    }
    if (chargeMultiplier !== undefined && (typeof chargeMultiplier !== "number" || !Number.isFinite(chargeMultiplier) || chargeMultiplier < 0 || chargeMultiplier > 10)) {
        return new Response(JSON.stringify({ success: false, error: messages.e400 }), { status: 400 });
    }
    if (nickname !== undefined && (typeof nickname !== "string" || nickname.length < 1 || nickname.length > 30)) {
        return new Response(JSON.stringify({ success: false, error: messages.e400 }), { status: 400 });
    }
    if (avatar !== undefined && avatar !== null && (typeof avatar !== "string" || avatar.length > 100)) {
        return new Response(JSON.stringify({ success: false, error: messages.e400 }), { status: 400 });
    }

    await prisma.user.update({
        where: { id: userId },
        data: {
            role: role,
            chargeMultiplier: chargeMultiplier,
            nickname: nickname,
            avatar: avatar,
        }
    });
    return Response.json({ success: true }, { status: 200 });
}
