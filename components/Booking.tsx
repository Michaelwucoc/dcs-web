'use client';
import { useState } from "react";
import UserOneline from "@/components/UserOneline";
import type { User } from "@/generated/prisma/client";
import { formatFLTToMinutes, formatRelativeFLTToMinutes } from "@/lib/datetime";
import DatetimeSelect from "@/components/DatetimeSelect";

type Booking = {
    id: number;
    startTime: Date;
    endTime: Date;
    console: string;
    users: {
        user: {
            id: number;
            username: string;
        }
    }[];
}

export function BookingCreatePanel({ consoles }: { consoles: { name: string, desc: string }[] }) {
    const [startTime, setStartTime] = useState(Date.now());
    const [endTime, setEndTime] = useState(Date.now());
    const [console, setConsole] = useState("");
    const [usernames, setUsernames] = useState("");
    const [message, setMessage] = useState("");
    const [error, setError] = useState("");

    async function handleSubmit() {
        const response = await fetch("/api/booking/create", {
            method: "POST",
            headers: {
                "Content-Type": "application/json",
            },
            body: JSON.stringify({ startTime, endTime, console, usernames: Array.from(new Set(usernames.split(',').map(u => u.trim()))) }),
        });
        const result = await response.json();
        if (result.error) {
            setError(result.error);
        } else {
            setMessage("创建成功，3秒后刷新");
            setError("");
            setTimeout(() => {
                location.reload();
            }, 3000);
        }
    }
    
    return (
        <div className="windowlike master-width">
            <h3>新建包机场事件</h3>
            <label><span className="info-label">开始时间</span>
                <DatetimeSelect onChange={(value) => setStartTime(value.getTime())} />
            </label>
            <label><span className="info-label">结束时间</span>
                <DatetimeSelect onChange={(value) => setEndTime(value.getTime())} />
            </label>
            <div style={{ display: "grid", columnGap: "1rem", gridTemplateColumns: "1fr 3fr", alignItems: "baseline", marginTop: "0.5rem" }}>
                <label className="info-label">机台</label>
                <select className="info-input" value={console} onChange={(e) => setConsole(e.target.value)}>
                    <option value="">--请选择机台--</option>
                    {consoles.map((console) => (
                        <option key={console.name} value={console.name}>
                            {console.desc}
                        </option>
                    ))}
                </select>
            </div>
            <div style={{ display: "grid", columnGap: "1rem", gridTemplateColumns: "1fr 3fr", alignItems: "baseline" }}>
                <label className="info-label">用户名</label><input className="info-input username" type="text" value={usernames} onChange={(e) => setUsernames(e.target.value)} />
            </div>
            <p>多个用户以逗号分隔</p>
            <button onClick={handleSubmit}>提交</button>
            {message && <p className="success">{message}</p>}
            {error && <p className="error">{error}</p>}
        </div>
    );
}

export function BookingSummaryCard({ booking, users, consoleDesc }: { booking: Booking, users: { user: User }[], consoleDesc: string }) {
    async function handleDelete() {
        const response = await fetch(`/api/booking/delete`, {
            method: "DELETE",
            headers: {
                "Content-Type": "application/json"
            },
            body: JSON.stringify({ id: booking.id })
        });
        if (!response.ok) {
            setError("删除失败");
        } else {
            setMessage("删除成功，3秒后刷新");
            setError("");
            setTimeout(() => {
                window.location.reload();
            }, 3000);
        }
    }
    const [message, setMessage] = useState(""); 
    const [error, setError] = useState(""); 
    return (
        <div className="windowlike master-width">
            <h5>{consoleDesc} {users.length}人</h5>
            <div style={{ display: "grid", rowGap: "0rem", margin: "0" }}>
                {users.map((u) => {
                    return (
                        <UserOneline key={u.user.id} user={u.user} clickable={true}/>
                    );
                })}
            </div>
            <div style={{ display: "grid", marginTop: "0.5rem", columnGap: "1rem", gridTemplateColumns: "3fr 1fr", alignItems: "baseline" }}>
                <span className="info-value">
                    {formatFLTToMinutes(booking.startTime.getTime(), false)} 至 {formatRelativeFLTToMinutes(booking.endTime.getTime(), booking.startTime.getTime())}<br/>
                    {message ? <p className="success">{message}</p> : error ? <p className="error">{error}</p> : `\u3000`}
                </span>
                <button className="danger" onClick={handleDelete}>删除</button>
            </div>
            
        </div>
    );
}
