import { NextResponse } from "next/server";
import { requireStaff } from "@/lib/auth";
import { completeVisit } from "@/lib/visits";
import { messages } from "@/lib/messages";

export async function POST(request: Request) {
    const staff = await requireStaff();
    if (!staff) {
        return NextResponse.json({ success: false, error: messages.e403_requireStaff }, { status: 403 });
    }

    const { userId } = await request.json();
    const settled = await completeVisit(Number(userId));
    if (!settled) {
        return Response.json({ success: false, error: messages.e400_notInVenue }, { status: 400 });
    }
    return Response.json({ success: true });
}
