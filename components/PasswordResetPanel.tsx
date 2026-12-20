'use client';
import { useState } from "react"
export default function PasswordResetPanel() {
    const [tempPassword, setTempPassword] = useState("");
    const [error, setError] = useState("");
    async function resetPassword(username: string) {
        setError("");
        setTempPassword("");
        try {
            const response = await fetch("/api/passwordReset", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ username })
            });
            const data = await response.json();
            if (data.success) {
                setTempPassword(data.tempPassword);
            } else {
                setError(data.error);
            }
        } catch (err) {
            setError("请求失败");
        }
    }
    return (<div className="windowlike master-width">
        <h3>重置密码</h3>
        <input type="text" placeholder="用户名" id="username" className="info-input username" style={{ width: "100%" }} />
        <button onClick={() => resetPassword((document.getElementById("username") as HTMLInputElement).value)}>重置</button>
        {error ? <p className="error">{error}</p> : tempPassword ? <p><span className="success">重置成功</span><span className="info-label"> 临时密码: </span><span className="temp-password info-value">{tempPassword}</span></p> : <p>&#x3000;</p>}
    </div>)
}
