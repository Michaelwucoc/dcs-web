"use client";
import { useState } from "react";
import UserOneline from "./UserOneline";
import { formatMoneyFen } from "@/lib/money";
import { formatRelativeFLTToMinutes } from "@/lib/datetime";
import SvgIcon from "./SvgIcon";
type PresentUserData = {
    id: number;
    username: string | null;
    nickname: string;
    role: string;
    chargeMultiplier: number;
    balance: number;
}

type VisitData = { id: number; enteredAt: Date }

type BookingData = { id: number; startTime: Date; endTime: Date; console: string }

export default function PresentUser({ user, visit, booking, manageView, antcpCharge, bookedConsoleDesc, }: { 
    user: PresentUserData,
    visit: VisitData | null,
    manageView: boolean,
    antcpCharge?: number,
    booking: BookingData | null,
    bookedConsoleDesc: string | null
}) {
    const [leaveButtonState, setLeaveButtonState] = useState<"avail" | "done">("avail");

    async function handleForceLeave() {
        await fetch("/api/forceleave", {
            method: "POST",
            headers: {
                "Content-Type": "application/json"
            },
            body: JSON.stringify({ userId: user.id })
        });
        setLeaveButtonState("done");
    }
    return (
        <div className="windowlike master-width card-with-avatar">
            <img className="avatar" src={`/api/avatar/${user.id}`} alt={user.nickname} />
            <div style={{ display: "grid", rowGap: "0rem" }}>
                <UserOneline user={user} clickable={manageView} />
                <div className="bipartite">
                    <span className="info-value"><SvgIcon name="enter" correctAlign={true}/>&thinsp;{formatRelativeFLTToMinutes(visit?.enteredAt.getTime() || booking!.startTime.getTime(), Date.now())}</span>
                    {booking ? (
                        <span className="info-value"><SvgIcon name="exit" correctAlign={true}/>&thinsp;{formatRelativeFLTToMinutes(booking!.endTime.getTime(), Date.now())}</span>
                    ) : null }
                </div>
                <div>
                    {
                    booking ? (
                        <span className="info-value"><SvgIcon name="event" correctAlign={true}/>&thinsp;{bookedConsoleDesc}</span>
                    ) :
                    manageView ? (
                        <span className="info-value"><SvgIcon name="wallet" correctAlign={true}/>&thinsp;{formatMoneyFen(user.balance - (antcpCharge ?? 0))}</span>
                    ) :
                    <span className="info-value">非包机</span>
                    }
                </div>
            </div>
            {manageView && (
            leaveButtonState === "avail" ? (
                <div className="Button danger" onClick={handleForceLeave} style={{ width: "5rem", height: "4rem"}}>手动<br/>离店</div>
            ) : (
                <div className="Button prepare" style={{ width: "5rem", height: "4rem", display: "grid", justifyItems: "center"}}><SvgIcon name="checkmark" fill="var(--color-success-bright)"/><span>已离店</span></div>
            )
            )}
        </div>
    )
}
