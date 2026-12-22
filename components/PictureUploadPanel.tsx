'use client';
import { useState } from "react";

export default function PictureUploadPanel() {
    const [file, setFile] = useState<File | null>(null);
    const [name, setName] = useState("");
    const [error, setError] = useState("");
    const [message, setMessage] = useState("");
    async function handleUpload() {
        if (!file) return;
        const formData = new FormData();
        formData.append("image", file);
        formData.append("name", name);

        const res = await fetch("/api/image/upload", {
            method: "POST",
            body: formData,
        });
        const data = await res.json();
        if (res.ok) {
            setMessage(`成功上传到 ${data.filename}`);
            setError("");
        } else {
            setError(data.error);
            setMessage("");
        }
    }
    return (
        <div className="windowlike master-width">
            <h3>上传图片</h3>
            <label>
                选择图片<br/>
                <input
                    type="file"
                    accept="image/*"
                    onChange={(e) => {
                        setFile(e.target.files ? e.target.files[0] : null)
                        if (e.target.files && e.target.files[0]) {
                            setName(e.target.files[0].name.replace(/\.[^.]+$/, ""));
                        }
                    }}
                />
            </label><br/>
            <label>
                图片名称：
                <input
                    type="text"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                />
            </label>
            <button type="submit" className="primary" onClick={handleUpload}>上传</button>
            <div style={{ minHeight: '1lh', textOverflow: 'ellipsis', whiteSpace: 'nowrap', overflow: 'hidden' }} className={`${error ? 'error' : 'success'}`}>
                {error || message}
            </div>
        </div>
    );
}
