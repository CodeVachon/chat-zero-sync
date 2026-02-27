import { useState } from "react";
import { ShieldCheck } from "lucide-react";
import type { AdminUser } from "@/components/admin/UserManagementPanel";
import type { InvitationRow } from "@/components/admin/InvitationPanel";
import type { AdminChannel } from "@/components/admin/ChannelManagementPanel";
import { UserManagementPanel } from "@/components/admin/UserManagementPanel";
import { InvitationPanel } from "@/components/admin/InvitationPanel";
import { ChannelManagementPanel } from "@/components/admin/ChannelManagementPanel";

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

type AdminTab = "users" | "channels" | "invitations";

interface AdminLayoutProps {
    users: AdminUser[];
    channels: AdminChannel[];
    invitations: InvitationRow[];
    currentUserId: string;
}

// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------

export function AdminLayout({ users, channels, invitations, currentUserId }: AdminLayoutProps) {
    const [activeTab, setActiveTab] = useState<AdminTab>("users");

    const tabs: { id: AdminTab; label: string; count?: number }[] = [
        { id: "users", label: "Users", count: users.length },
        { id: "channels", label: "Channels", count: channels.length },
        { id: "invitations", label: "Invitations" }
    ];

    return (
        <div className="flex flex-1 flex-col overflow-auto p-6">
            {/* Header */}
            <div className="flex items-center gap-2 mb-1">
                <ShieldCheck className="size-5 text-primary" />
                <h1 className="text-2xl font-semibold">Administration</h1>
            </div>
            <p className="text-muted-foreground text-sm mb-6">
                Manage workspace users, channels, and invitations.
            </p>

            {/* Tab navigation */}
            <div className="flex gap-0 border-b mb-6">
                {tabs.map((tab) => (
                    <button
                        key={tab.id}
                        onClick={() => setActiveTab(tab.id)}
                        className={[
                            "px-4 py-2 text-sm font-medium transition-colors border-b-2 flex items-center gap-1.5",
                            activeTab === tab.id
                                ? "border-primary text-foreground"
                                : "border-transparent text-muted-foreground hover:text-foreground"
                        ].join(" ")}
                    >
                        {tab.label}
                        {tab.count !== undefined && (
                            <span
                                className={[
                                    "rounded-full px-1.5 py-0.5 text-xs font-medium leading-none",
                                    activeTab === tab.id
                                        ? "bg-primary/10 text-primary"
                                        : "bg-muted text-muted-foreground"
                                ].join(" ")}
                            >
                                {tab.count}
                            </span>
                        )}
                    </button>
                ))}
            </div>

            {/* Tab content */}
            {activeTab === "users" && (
                <UserManagementPanel users={users} currentUserId={currentUserId} />
            )}
            {activeTab === "channels" && <ChannelManagementPanel channels={channels} />}
            {activeTab === "invitations" && <InvitationPanel invitations={invitations} />}
        </div>
    );
}
