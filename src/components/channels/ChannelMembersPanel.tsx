import { useState } from "react";
import { useQuery } from "@rocicorp/zero/react";
import { UserPlus, X } from "lucide-react";
import { useZero } from "@/hooks/useZero";
import { mutators } from "@/zero/mutators";
import { queries } from "@/zero/queries";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Skeleton } from "@/components/ui/skeleton";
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
import { InviteToChannelModal } from "@/components/channels/InviteToChannelModal";
import { getInitials } from "@/lib/avatar-utils";

// ---------------------------------------------------------------------------
// Props
// ---------------------------------------------------------------------------

interface ChannelMembersPanelProps {
    channelId: string;
    channelName: string;
    currentUserRole: "owner" | "member" | null;
    isAdmin: boolean;
}

// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------

export function ChannelMembersPanel({
    channelId,
    channelName,
    currentUserRole,
    isAdmin
}: ChannelMembersPanelProps) {
    const zero = useZero();
    const [members, membersStatus] = useQuery(queries.channelMembers({ channelId }));
    const [allUsers] = useQuery(queries.users());

    const [inviteOpen, setInviteOpen] = useState(false);
    const [removeTarget, setRemoveTarget] = useState<{ userId: string; name: string } | null>(null);

    const canManage = currentUserRole === "owner" || isAdmin;

    const usersById = Object.fromEntries(allUsers.map((u) => [u.id, u]));

    const handleRemove = async () => {
        if (!removeTarget) return;
        await zero.mutate(
            mutators.channels.removeMember({ channelId, userId: removeTarget.userId })
        );
        setRemoveTarget(null);
    };

    // Sort: owners first, then members alphabetically by name
    const sortedMembers = [...members].sort((a, b) => {
        if (a.role === "owner" && b.role !== "owner") return -1;
        if (a.role !== "owner" && b.role === "owner") return 1;
        const aName = usersById[a.userId]?.name ?? "";
        const bName = usersById[b.userId]?.name ?? "";
        return aName.localeCompare(bName);
    });

    const memberIds = members.map((m) => m.userId);

    return (
        <>
            <div className="flex h-full flex-col">
                {/* Header */}
                <div className="flex shrink-0 items-center justify-between border-b px-4 py-3">
                    <h2 className="font-semibold text-sm">
                        Members ({membersStatus.type === "unknown" ? "…" : members.length})
                    </h2>
                    {canManage && (
                        <Button
                            variant="ghost"
                            size="icon-sm"
                            onClick={() => setInviteOpen(true)}
                            aria-label="Invite people"
                        >
                            <UserPlus className="h-4 w-4" />
                        </Button>
                    )}
                </div>

                {/* Member list */}
                <ScrollArea className="flex-1">
                    <div className="flex flex-col gap-0.5 p-2">
                        {membersStatus.type === "unknown" ? (
                            [1, 2, 3].map((i) => (
                                <div key={i} className="flex items-center gap-2 px-2 py-1.5">
                                    <Skeleton className="h-7 w-7 rounded-full" />
                                    <Skeleton className="h-4 flex-1 rounded" />
                                </div>
                            ))
                        ) : sortedMembers.length === 0 ? (
                            <p className="px-2 py-4 text-center text-sm text-muted-foreground">
                                No members found
                            </p>
                        ) : (
                            sortedMembers.map((member) => {
                                const u = usersById[member.userId];
                                const displayName = u?.name ?? "Unknown";

                                return (
                                    <div
                                        key={member.id}
                                        className="group flex items-center gap-2 rounded-md px-2 py-1.5 hover:bg-accent"
                                    >
                                        <Avatar className="h-7 w-7 shrink-0 text-xs">
                                            <AvatarFallback className="bg-muted">
                                                {getInitials(displayName)}
                                            </AvatarFallback>
                                        </Avatar>
                                        <span className="flex-1 truncate text-sm">
                                            {displayName}
                                        </span>
                                        {member.role === "owner" && (
                                            <Badge
                                                variant="secondary"
                                                className="shrink-0 text-[10px] px-1.5 py-0"
                                            >
                                                Owner
                                            </Badge>
                                        )}
                                        {canManage && member.role !== "owner" && (
                                            <Button
                                                variant="ghost"
                                                size="icon-sm"
                                                className="shrink-0 opacity-0 group-hover:opacity-100 h-6 w-6"
                                                aria-label={`Remove ${displayName}`}
                                                onClick={() =>
                                                    setRemoveTarget({
                                                        userId: member.userId,
                                                        name: displayName
                                                    })
                                                }
                                            >
                                                <X className="h-3.5 w-3.5" />
                                            </Button>
                                        )}
                                    </div>
                                );
                            })
                        )}
                    </div>
                </ScrollArea>
            </div>

            {/* Invite modal */}
            <InviteToChannelModal
                channelId={channelId}
                channelName={channelName}
                existingMemberIds={memberIds}
                open={inviteOpen}
                onOpenChange={setInviteOpen}
            />

            {/* Remove confirmation */}
            <AlertDialog
                open={removeTarget !== null}
                onOpenChange={(open) => {
                    if (!open) setRemoveTarget(null);
                }}
            >
                <AlertDialogContent>
                    <AlertDialogHeader>
                        <AlertDialogTitle>Remove member</AlertDialogTitle>
                        <AlertDialogDescription>
                            Remove <strong>{removeTarget?.name}</strong> from #{channelName}? They
                            can rejoin if the channel is public.
                        </AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                        <AlertDialogCancel onClick={() => setRemoveTarget(null)}>
                            Cancel
                        </AlertDialogCancel>
                        <AlertDialogAction
                            variant="destructive"
                            onClick={() => void handleRemove()}
                        >
                            Remove
                        </AlertDialogAction>
                    </AlertDialogFooter>
                </AlertDialogContent>
            </AlertDialog>
        </>
    );
}
