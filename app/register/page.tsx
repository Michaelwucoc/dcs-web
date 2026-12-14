"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import Link from "next/dist/client/link";

export default function Register() {
    const [username, setUsername] = useState("");
    const [nickname, setNickname] = useState("");
    const [password, setPassword] = useState("");
    const [password2, setPassword2] = useState(""); 
    const [error, setError] = useState("");
    const [message, setMessage] = useState("");
    const [captcha, setCaptcha] = useState<{
        id: string;
        svg: string;
    } | null>(null);
    const [captchaAnswer, setCaptchaAnswer] = useState("");
    async function fetchCaptcha() {
        const response = await fetch("/api/captcha");
        const data = await response.json();
        setCaptcha({
            id: data.id,
            svg: data.svg
        });
    }
    useEffect(() => {
        fetchCaptcha();
    }, []);

    const router = useRouter();

    async function handleSubmit(e: React.FormEvent) {
        e.preventDefault();

        if (password !== password2) {
            setError("两次输入的密码不一致");
            return;
        }

        const response = await fetch("/api/register", {
            method: "POST",
            headers: {
                "Content-Type": "application/json",
            },
            body: JSON.stringify({
                username,
                password,
                nickname,
                captchaId: captcha?.id,
                captchaAnswer,
            }),
        });

        const result = await response.json();

        if (result.success) {
            setMessage("注册成功，3秒后返回首页");
            setError("");
            setTimeout(() => {
                router.push("/");
            }, 3000);
        } else {
            setError(result.error);
        }
    }

    return (
        <main><h1>注册</h1>

            <form className="windowlike generic-vert-grid" onSubmit={handleSubmit}>
                <div><label className="info-label">用户名</label><br/>
                    <input
                        className="long-input info-input username"
                        type="text"
                        value={username}
                        placeholder="/^(!?[1-9]\d{4,10})\w{3,}$/"
                        onChange={(e) => setUsername(e.target.value)}
                /> </div>
                <div><label className="info-label">显示名</label><br/>
                    <input
                        className="long-input info-input"
                        type="text"
                        value={nickname}
                        onChange={(e) => setNickname(e.target.value)}
                /></div>
                <div><label className="info-label">密码</label><br/>
                    <input
                        className="long-input info-input"
                        type="password"
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                /></div>
                <div><label className="info-label">再次输入密码</label><br/>
                    <input
                        className="long-input info-input"
                        type="password"
                        value={password2}
                        onChange={(e) => setPassword2(e.target.value)}
                /></div>
                <div><label className="info-label">验证码</label><br/>
                    {captcha && <div style={{ justifyContent: "center", display: "flex" }}>
                        <img 
                            src={`data:image/svg+xml;utf8,${encodeURIComponent(captcha.svg)}`} 
                            alt="captcha"
                            onClick={fetchCaptcha}
                            style={{ cursor: "pointer" }}
                        />
                    </div>}
                    <input
                        className="long-input info-input"
                        type="text"
                        value={captchaAnswer}
                        onChange={(e) => setCaptchaAnswer(e.target.value)}
                /></div>
                <div onClick={handleSubmit} className="Button primary">注册</div>
                <p className="error">{error}</p>
                <p className="success">{message}</p>
            </form>
            
            <div className="master-width invwindow">
                <Link href="/" className="Button escape">返回</Link>
            </div>
        </main>
    );
}
