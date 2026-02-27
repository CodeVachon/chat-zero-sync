import { useState } from "react";
import { createFileRoute, useRouter } from "@tanstack/react-router";
import { useQuery } from "@rocicorp/zero/react";
import { Settings, Users, LogOut } from "lucide-react";
import { useZero } from "@/hooks/useZero";
import { mutators } from "@/zero/mutators";
import { queries } from "@/zero/queries";
import { ChannelTopbar } from "@/components/layout/Topbar";
import { ChannelMembersPanel } from "@/components/channels/ChannelMembersPanel";
import { ChannelSettingsPanel } from "@/components/channels/ChannelSettingsPanel";
import { MessageList } from "@/components/messaging/MessageList";
import { MessageComposer } from "@/components/messaging/MessageComposer";
import { Button } from "@/components/ui/button";
import {
    AlertDialog,
    AlertDialogAction,
    AlertDialogCancel,
    AlertDialogContent,
    AlertDialogDescription,
    AlertDialogFooter,
    AlertDialogHeader,
    AlertDialogTitle
} from "@/components/ui/alert-dialog";

export const Route = createFileRoute("/_app/channels/$channelId")({
    component: ChannelView
});

function ChannelView() {
    const { channelId } = Route.useParams();
    const router = useRouter();
    const zero = useZero();
    const currentUserId = zero.userID;

    // Route context gives us the session (merged from _app beforeLoad)
    const { session } = Route.useRouteContext();
    const isAdmin = session.user.role === "admin";

    const [channels] = useQuery(queries.channels());
    const [members, membersStatus] = useQuery(queries.channelMembers({ channelId }));

    const [membersPanelOpen, setMembersPanelOpen] = useState(false);
    const [settingsPanelOpen, setSettingsPanelOpen] = useState(false);
    const [leaveConfirmOpen, setLeaveConfirmOpen] = useState(false);
    const [leaveError, setLeaveError] = useState<string | null>(null);

    const channel = channels.find((ch) => ch.id === channelId);
    const myMembership = members.find((m) => m.userId === currentUserId);
    const canManage = myMembership?.role === "owner" || isAdmin;

    // Type-safe role narrowing — avoids an unsafe `as` cast on Zero's string return
    const myChannelRole: "owner" | "member" | null = (() => {
        const r = myMembership?.role;
        if (r === "owner" || r === "member") return r;
        return null;
    })();

    const handleLeave = async () => {
        setLeaveError(null);
        try {
            await zero.mutate(mutators.channels.leave({ channelId }));
            setLeaveConfirmOpen(false);
            await router.navigate({ to: "/" });
        } catch (err) {
            setLeaveError(err instanceof Error ? err.message : "Failed to leave channel");
            setLeaveConfirmOpen(false);
        }
    };

    if (!channel) {
        return (
            <div className="flex flex-1 flex-col items-center justify-center text-muted-foreground">
                {membersStatus.type === "unknown" ? (
                    <span className="animate-pulse">Loading…</span>
                ) : (
                    "Channel not found or you don't have access."
                )}
            </div>
        );
    }

    const memberCount = membersStatus.type === "unknown" ? undefined : members.length;

    const topbarActions = (
        <div className="flex items-center gap-1">
            {/* Leave channel — non-owners only */}
            {myMembership && myMembership.role !== "owner" && (
                <Button
                    variant="ghost"
                    size="icon-sm"
                    onClick={() => setLeaveConfirmOpen(true)}
                    aria-label="Leave channel"
                    title="Leave channel"
                >
                    <LogOut className="h-4 w-4" />
                </Button>
            )}

            {/* Settings — owner / admin only */}
            {canManage && (
                <Button
                    variant="ghost"
                    size="icon-sm"
                    onClick={() => setSettingsPanelOpen(true)}
                    aria-label="Channel settings"
                    title="Channel settings"
                >
                    <Settings className="h-4 w-4" />
                </Button>
            )}

            {/* Members panel toggle */}
            <Button
                variant={membersPanelOpen ? "secondary" : "ghost"}
                size="icon-sm"
                onClick={() => setMembersPanelOpen((v) => !v)}
                aria-label="Toggle members panel"
                title="Members"
            >
                <Users className="h-4 w-4" />
            </Button>
        </div>
    );

    return (
        <>
            <div className="flex flex-1 flex-col overflow-hidden">
                {/* Topbar */}
                <ChannelTopbar
                    name={channel.name}
                    description={channel.description}
                    memberCount={memberCount}
                    actions={topbarActions}
                />

                {/* Archived banner */}
                {channel.isArchived && (
                    <div className="shrink-0 border-b bg-amber-50 dark:bg-amber-950/30 px-4 py-2 text-sm text-amber-800 dark:text-amber-200">
                        This channel has been archived. It is read-only.
                    </div>
                )}

                {leaveError && (
                    <div className="shrink-0 border-b bg-destructive/10 px-4 py-2 text-sm text-destructive">
                        {leaveError}
                    </div>
                )}

                {/* Content area */}
                <div className="flex flex-1 overflow-hidden">
                    {/* Main content — messages + composer */}
                    <div className="flex flex-1 flex-col overflow-hidden">
                        <MessageList
                            channelId={channelId}
                            channelName={channel.name}
                            currentUserChannelRole={myChannelRole}
                            isAdmin={isAdmin}
                        />
                        <div className="shrink-0 px-4 py-3">
                            <MessageComposer
                                channelId={channelId}
                                channelName={channel.name}
                                disabled={channel.isArchived || !myMembership}
                            />
                        </div>
                    </div>

                    {/* Members panel */}
                    {membersPanelOpen && (
                        <aside className="w-60 shrink-0 border-l overflow-hidden flex flex-col">
                            <ChannelMembersPanel
                                channelId={channelId}
                                channelName={channel.name}
                                currentUserRole={myChannelRole}
                                isAdmin={isAdmin}
                            />
                        </aside>
                    )}
                </div>
            </div>

            {/* Settings panel */}
            {canManage && (
                <ChannelSettingsPanel
                    channel={channel}
                    open={settingsPanelOpen}
                    onOpenChange={setSettingsPanelOpen}
                    isAdmin={isAdmin}
                />
            )}

            {/* Leave confirmation */}
            <AlertDialog open={leaveConfirmOpen} onOpenChange={setLeaveConfirmOpen}>
                <AlertDialogContent>
                    <AlertDialogHeader>
                        <AlertDialogTitle>Leave #{channel.name}?</AlertDialogTitle>
                        <AlertDialogDescription>
                            You will lose access to this channel. You can rejoin later if it is
                            public.
                        </AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                        <AlertDialogCancel>Stay</AlertDialogCancel>
                        <AlertDialogAction variant="destructive" onClick={() => void handleLeave()}>
                            Leave channel
                        </AlertDialogAction>
                    </AlertDialogFooter>
                </AlertDialogContent>
            </AlertDialog>
        </>
    );
}
