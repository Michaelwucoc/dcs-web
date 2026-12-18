"use client";
import { useState } from "react";
import { formatMoneyFen } from "@/lib/money";
import { calculateCharge } from "@/lib/pricingv2";
import DatetimeInput from "@/components/DatetimeInput";
import DatetimeSelect from "@/components/DatetimeSelect";
import rater from "@/profiles/ratev2/normal";

export default function ChargeCalc() {
    const [enterTime, setEnterTime] = useState(Date.now());
    const [leaveTime, setLeaveTime] = useState(Date.now());

    let price = null;
    if (enterTime && leaveTime) {
        price = calculateCharge(new Date(enterTime), new Date(leaveTime), rater);
    }
    
    return (<>
        <div className="windowlike master-width generic-vert-grid"><h3>输入时间</h3>
            <label><span className="info-label">进店</span>
            <DatetimeSelect defaultValue={enterTime} onChange={(value) => setEnterTime(value.getTime())} />
            </label>
            <label><span className="info-label">离店</span>
            <DatetimeSelect defaultValue={leaveTime} onChange={(value) => setLeaveTime(value.getTime())} />
            </label>
        </div>
        <div className="windowlike master-width"><h3>结果</h3>
            价格: <br/>
            <span className="info-value">{price ? formatMoneyFen(price.total) : "未计算"}</span><br/>
            价格明细: <br/>
            <span style={{ whiteSpace: "pre-wrap" }}>{price ? price.priceDetail : "未计算"}</span>
        </div>
    </>)
}
