"use client";
import { formatMoneyFen } from "@/lib/money"
import { useState } from "react";
import { formatTimeMagnitude } from "@/lib/datetime"
import { formatFLTToMinutes } from "@/lib/datetime"
import { useRouter } from "next/navigation";
import DatetimeSelect from "@/components/DatetimeSelect";

export default function DepositDietsPanel({
    userId,
    diets,
    manual,
}: {
    userId: number,
    diets: {
        name: string;
        availFrom: string | null;
        availTill: string | null;
        cash: number;
        bonus: number;
        remaining: number | null;
        bonusExpires?: number;
    }[],
    manual: boolean;
}) {
    const [error, setError] = useState("");
    const [message, setMessage] = useState("");
    const now = new Date();
    const [timestamp, SetTimestamp] = useState(now);

    async function handleManualDepositSubmit({ userId, dietName, manualTimeStamp } : { userId: number, dietName: string, manualTimeStamp: string }) {
        const response = await fetch('/api/manualDeposit', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({ userId, dietName, manualTimeStamp })
        });
        const result = await response.json();
        if (result.success) {
            setError("");
            setMessage("充值成功，3秒后刷新");
            setTimeout(() => location.reload(), 3000);
        } else {
            setError(result.error);
            setMessage("");
        }
    }

    const router = useRouter();
    async function handlePayment(dietName: string, bank: string) {
        const { orderNo } = await (await fetch("/api/orderDeposit", {
            method: "POST",
            headers: {
                "Content-Type": "application/json"
            },
            body: JSON.stringify({
                userId,
                dietName,
                bank,
                returnUrl: `${process.env.NEXT_PUBLIC_BASE_URL}/dashboard`
            })
        })).json();
        router.push(`/pay?order=${orderNo}`);
    }

    return (
        <div className="windowlike master-width">
            { manual ? <h3>手动定额充值</h3> : <h3>充值套餐</h3> }
            <div className="generic-vert-grid">
                <div className="tripartite">
                    {diets.map((diet) => (
                        <label className="radio-card" key={diet.name}>
                        <input
                            type="radio"
                            name="deposit-diet"
                            value={diet.name}
                            disabled={diet.availFrom !== null && new Date(diet.availFrom) > now || diet.availTill !== null && new Date(diet.availTill) < now}
                        />
                        <p>充 <b>{formatMoneyFen(diet.cash, false)} </b><br/>
                        赠 <b>{formatMoneyFen(diet.bonus, false)}</b><br/>
                        { diet.bonusExpires ? <>有效期 <b>{formatTimeMagnitude(diet.bonusExpires)}</b></> : <span className="disabled">不限时</span> }<br/>
                        { diet.availTill ? <><b>{formatTimeMagnitude(new Date(diet.availTill).getTime() - now.getTime())}</b> 后下架</> : <span className="disabled">常驻</span> }<br/>
                        <span className={diet.remaining ? "" : "disabled"}>剩 <b>{diet.remaining || '\u221e'}</b> 次</span></p>
                        </label>
                    ))}
                </div>
                { manual ?
                    <div>
                        <label>到账时间戳</label><br />
                        <DatetimeSelect defaultValue={timestamp.getTime()} onChange={(value) => SetTimestamp(value)} />
                        <button className="Button" onClick={() => {
                            const selectedDiet = (document.querySelector('input[name="deposit-diet"]:checked') as HTMLInputElement)?.value;
                            const manualTimeStamp = timestamp.toISOString();
                            if (selectedDiet && manualTimeStamp) {
                                handleManualDepositSubmit({ userId, dietName: selectedDiet, manualTimeStamp });
                            }
                        } }>提交</button>
                    </div>
                :
                    <div className="bipartite">
                        <div className="Button alipay" onClick={() => {
                            const selectedDiet = (document.querySelector('input[name="deposit-diet"]:checked') as HTMLInputElement)?.value;
                            if (selectedDiet) {
                                handlePayment(selectedDiet, "alipay");
                            }
                        }}>使用支付宝</div>
                        <div className="Button wechat" onClick={() => {
                            const selectedDiet = (document.querySelector('input[name="deposit-diet"]:checked') as HTMLInputElement)?.value;
                            if (selectedDiet) {
                                handlePayment(selectedDiet, "wxpay");
                            }
                        }}>使用微信支付</div>
                    </div>
                }
                { manual ?
                    <>
                        {error && <p className="error">{error}</p>}
                        {message && <p className="success">{message}</p>}
                    </>
                : null
                }
            </div>
        </div>
    );
}
