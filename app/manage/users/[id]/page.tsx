"use server";
import { prisma } from "@/lib/prisma";
import { notFound } from "next/navigation";
import { formatMoneyFen } from "@/lib/money";
import ManualBalanceChangeForm from "@/components/ManualBalanceChangeForm";
import { getCurrentUser } from "@/lib/auth";
import RoleEditPanel from "@/components/RoleEditPanel";
import UserOneline from "@/components/UserOneline";
import DepositDietsPanel from "@/components/DepositDietsPanel";
import NavigateButton from "@/components/NavigateButton";
import { formatFLTToMinutes } from "@/lib/datetime"
import { getUserAvailDepositDiets } from "@/lib/users";
import ManageNavigation from "@/components/ManageNavigation";
import { getBalance } from "@/lib/balance";

export default async function CurrentUserPage({
    params,
} : {
    params: Promise<{ id: string }>
}) {
    const { id } = await params;
    const user = await prisma.user.findUnique({
        where: { id: Number(id) }
    }); if (!user) {
        notFound();
    }
    const balance = await getBalance(user.id);

    const currentUser = await getCurrentUser();
    if (!currentUser || (currentUser.role !== "ADMIN" && user.role === "ADMIN")) {
        return (
            <main>
            <h2>用户信息</h2>
            <UserOneline user={user} /><br/>
            <p>您没有权限查看或操作该用户。</p>
            </main>
        )
    }

    const adminOperates = currentUser.role === "ADMIN";

    const lastVisit = await prisma.visit.findFirst({
        where: { userId: Number(id) },
        orderBy: { enteredAt: "desc" }
    });
    const isInVenue = lastVisit && !lastVisit.leftAt;
    const enteredOrLeftInfo = isInVenue ?
        <>本次进店：<span className="info-value">{formatFLTToMinutes(lastVisit?.enteredAt.getTime())}</span></>
        : lastVisit?.leftAt ?
        <>上次离店：<span className="info-value">{formatFLTToMinutes(lastVisit?.leftAt.getTime())}</span></>
        : <>未曾进店</>;

    return (
        <main>
            <ManageNavigation buttonLogout={false} />
            <div className="card-with-avatar invwindow master-width">
                <img className="avatar" src={`/avatar/${user.id}`} alt={user.nickname} />
                <div className="generic-vert-grid">
                    <UserOneline user={user} clickable={true} />
                    <div className="bipartite">
                        <NavigateButton href={`/manage/users/${user.id}/ledgers`} buttonText="查看余额变动" buttonColor="action" inline={true} />
                        <NavigateButton href={`/manage/users/${user.id}/visits`} buttonText="查看来店记录" buttonColor="action" inline={true} />
                    </div>
                </div>
            </div>

            <div className="windowlike master-width">
                余额：<span className="info-value">{formatMoneyFen(balance.total)}&thinsp;=&thinsp;<span className="cash">{formatMoneyFen(balance.cash)}</span>&thinsp;+&thinsp;<span className="bonus">{formatMoneyFen(balance.bonus)}</span></span>&#x3000;
                倍率：<span className="info-value" style={user.chargeMultiplier < 1 ? { color: 'var(--cnt-orange)'} : {}}>{user.chargeMultiplier.toFixed(2)}</span><br/>
                已验证QQ号：<span className="info-value">{user.qqid ?? "无"}</span>&#x3000;{user.pendingQqid && <>待验证：<span className="info-value" style={{ color: 'var(--color-disabled2)'}}>{user.pendingQqid}</span></>}<br/>
                {enteredOrLeftInfo}
            </div>

            <DepositDietsPanel userId={user.id} diets={await getUserAvailDepositDiets(user.id)} manual={true} />
            <ManualBalanceChangeForm userId={user.id} adminOperates={adminOperates} />

            { currentUser.role === "ADMIN" && <RoleEditPanel userId={user.id} userCurrentRole={user.role} chargeMultiplier={user.chargeMultiplier} /> }
        </main>
    );
}
