import { changeBalance } from "@/lib/balance";
import { requireStaff, requireAdmin } from "@/lib/auth";
import { messages } from "@/lib/messages";

export async function POST(request: Request) {
    const staff = await requireStaff();
    if (!staff) {
        return Response.json({ success: false, message: messages.e403_requireStaff }, { status: 403 });
    }
    const { userId, cashDelta, bonusDelta, note } = await request.json();
    if (!Number.isInteger(userId) || userId <= 0 || !Number.isInteger(cashDelta) || !Number.isInteger(bonusDelta)) {
        return Response.json({ success: false, message: messages.e400 }, { status: 400 });
    }
    if (typeof note !== "string" || note.length > 200) {
        return Response.json({ success: false, message: messages.e400 }, { status: 400 });
    }
    if (cashDelta !== 0) {
        const admin = await requireAdmin();
        if (!admin) {
            return Response.json({ success: false, message: messages.e403_requireAdmin }, { status: 403 });
        }
    }
    await changeBalance(userId, cashDelta, bonusDelta, note);
    return Response.json({ success: true });
}
