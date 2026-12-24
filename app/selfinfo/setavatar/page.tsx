import fs from "fs";
import SetAvatarPanel from "@/components/SetAvatarPanel";
import { requireUserOrRedirect } from "@/lib/auth";
import PlayerNavigation from "@/components/PlayerNavigation";
import path from "path";

export default async function SetAvatarPage() {
    const avatars = JSON.parse(fs.readFileSync(path.join(process.env.IMG_INTERN_PATH!, "avatars/avatars.json"), "utf-8"));
    const user = await requireUserOrRedirect();
    
    return (
        <main>
            <PlayerNavigation  buttonLogout={false} />
            
            <div className="master-width invwindow bipartite">
                <h2>设置头像</h2>
                <div>
                    当前头像：
                    <img className="avatar inline" src={`/avatar/${user.id}`} alt={user.nickname} />
                </div>
            </div>
            <SetAvatarPanel avatars={avatars} userId={user.id} />
        </main>
    );
}
