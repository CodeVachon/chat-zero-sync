import { useState } from "react";
import { useRouter, Link, useMatchRoute } from "@tanstack/react-router";
import { Hash, Plus, Settings, LogOut, ShieldCheck, Compass, Archive } from "lucide-react";
import { useQuery } from "@rocicorp/zero/react";
import { signOut } from "@/lib/auth-client";
import { queries } from "@/zero/queries";
import { useZero } from "@/hooks/useZero";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Skeleton } from "@/components/ui/skeleton";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuSeparator,
    DropdownMenuTrigger
} from "@/components/ui/dropdown-menu";
import { Separator } from "@/components/ui/separator";
import { CreateChannelModal } from "@/components/channels/CreateChannelModal";
import { NewDmModal } from "@/components/dm/NewDmModal";
import { getInitials, avatarColorForId } from "@/lib/avatar-utils";
import { isLightColor } from "@/lib/color-utils";
import type { Session, User } from "@/lib/auth";

interface SidebarProps {
    session: { session: Session; user: User };
    onNavigate?: () => void;
}

// ---------------------------------------------------------------------------
// Sidebar
// ---------------------------------------------------------------------------

export function Sidebar({ session, onNavigate }: SidebarProps) {
    const router = useRouter();
    const matchRoute = useMatchRoute();
    const zero = useZero();

    const [channels, channelsStatus] = useQuery(queries.channels());
    const [dmConversations, dmStatus] = useQuery(queries.dmConversations());
    const [allUsers] = useQuery(queries.users());
    const [userPrefs] = useQuery(queries.userPreferences());

    const [createChannelOpen, setCreateChannelOpen] = useState(false);
    const [newDmOpen, setNewDmOpen] = useState(false);
    const [showArchived, setShowArchived] = useState(false);

    const user = session.user;
    const myPrefs = userPrefs[0];
    const displayName = myPrefs?.displayName ?? user.name;
    const primaryColor = myPrefs?.primaryColor ?? "#06b6d4";
    const avatarFg = isLightColor(primaryColor) ? "#000000" : "#ffffff";

    // Build a lookup map for user info by ID
    const usersById = Object.fromEntries(allUsers.map((u) => [u.id, u]));

    const activeChannels = channels.filter((ch) => !ch.isArchived);
    const archivedChannels = channels.filter((ch) => ch.isArchived);

    const handleSignOut = async () => {
        await signOut();
        void zero?.close();
        await router.navigate({ to: "/login" });
    };

    return (
        <TooltipProvider delay={300}>
            <div className="flex h-full flex-col">
                {/* Workspace header */}
                <div className="flex h-14 shrink-0 items-center border-b px-4">
                    <span className="text-sidebar-foreground font-semibold truncate">
                        Chat Zero Sync
                    </span>
                </div>

                {/* Scrollable nav */}
                <ScrollArea className="flex-1 px-2 py-3">
                    {/* Channels section */}
                    <div className="mb-2">
                        <div className="flex items-center justify-between px-2 mb-1">
                            <span className="text-sidebar-foreground/60 text-xs font-semibold uppercase tracking-wider">
                                Channels
                            </span>
                            <Tooltip>
                                <TooltipTrigger
                                    render={
                                        <Button
                                            variant="ghost"
                                            size="icon"
                                            className="h-5 w-5 text-sidebar-foreground/60 hover:text-sidebar-foreground"
                                            aria-label="Create channel"
                                            onClick={() => setCreateChannelOpen(true)}
                                        />
                                    }
                                >
                                    <Plus className="h-3.5 w-3.5" />
                                </TooltipTrigger>
                                <TooltipContent side="right">Create channel</TooltipContent>
                            </Tooltip>
                        </div>

                        {channelsStatus.type === "unknown" ? (
                            // Loading skeletons
                            <div className="space-y-1 px-2">
                                {[1, 2, 3].map((i) => (
                                    <Skeleton key={i} className="h-7 w-full rounded-md" />
                                ))}
                            </div>
                        ) : (
                            <div className="space-y-0.5">
                                {activeChannels.map((channel) => {
                                    const isActive = !!matchRoute({
                                        to: "/channels/$channelId",
                                        params: { channelId: channel.id }
                                    });
                                    return (
                                        <Tooltip key={channel.id}>
                                            <TooltipTrigger
                                                render={
                                                    <Link
                                                        to="/channels/$channelId"
                                                        params={{ channelId: channel.id }}
                                                        onClick={onNavigate}
                                                        className={[
                                                            "flex items-center gap-2 rounded-md px-2 py-1.5 text-sm transition-colors w-full",
                                                            isActive
                                                                ? "bg-sidebar-accent text-sidebar-accent-foreground font-medium"
                                                                : "text-sidebar-foreground/80 hover:bg-sidebar-accent/50 hover:text-sidebar-foreground"
                                                        ].join(" ")}
                                                    />
                                                }
                                            >
                                                <Hash className="h-4 w-4 shrink-0 opacity-60" />
                                                <span className="truncate">{channel.name}</span>
                                            </TooltipTrigger>
                                            {channel.description && (
                                                <TooltipContent side="right" className="max-w-xs">
                                                    {channel.description}
                                                </TooltipContent>
                                            )}
                                        </Tooltip>
                                    );
                                })}

                                {/* Archived channels */}
                                {archivedChannels.length > 0 && (
                                    <div className="mt-1">
                                        <button
                                            onClick={() => setShowArchived((v) => !v)}
                                            className="flex items-center gap-1.5 px-2 py-1 text-xs text-sidebar-foreground/40 hover:text-sidebar-foreground/60 transition-colors w-full"
                                        >
                                            <Archive className="h-3 w-3" />
                                            {showArchived ? "Hide" : "Show"} archived (
                                            {archivedChannels.length})
                                        </button>
                                        {showArchived &&
                                            archivedChannels.map((channel) => {
                                                const isActive = !!matchRoute({
                                                    to: "/channels/$channelId",
                                                    params: { channelId: channel.id }
                                                });
                                                return (
                                                    <Link
                                                        key={channel.id}
                                                        to="/channels/$channelId"
                                                        params={{ channelId: channel.id }}
                                                        onClick={onNavigate}
                                                        className={[
                                                            "flex items-center gap-2 rounded-md px-2 py-1.5 text-sm transition-colors w-full opacity-60",
                                                            isActive
                                                                ? "bg-sidebar-accent text-sidebar-accent-foreground"
                                                                : "text-sidebar-foreground/60 hover:bg-sidebar-accent/50 hover:text-sidebar-foreground"
                                                        ].join(" ")}
                                                    >
                                                        <Hash className="h-4 w-4 shrink-0" />
                                                        <span className="truncate italic">
                                                            {channel.name}
                                                        </span>
                                                    </Link>
                                                );
                                            })}
                                    </div>
                                )}

                                {/* Browse channels link */}
                                <Link
                                    to="/channels/browse"
                                    onClick={onNavigate}
                                    className="flex items-center gap-2 rounded-md px-2 py-1.5 text-sm text-sidebar-foreground/50 hover:bg-sidebar-accent/50 hover:text-sidebar-foreground transition-colors w-full mt-0.5"
                                >
                                    <Compass className="h-4 w-4 shrink-0" />
                                    <span>Browse channels</span>
                                </Link>
                            </div>
                        )}
                    </div>

                    <Separator className="my-2 opacity-30" />

                    {/* Direct Messages section */}
                    <div className="mt-2">
                        <div className="flex items-center justify-between px-2 mb-1">
                            <span className="text-sidebar-foreground/60 text-xs font-semibold uppercase tracking-wider">
                                Direct Messages
                            </span>
                            <Tooltip>
                                <TooltipTrigger
                                    render={
                                        <Button
                                            variant="ghost"
                                            size="icon"
                                            className="h-5 w-5 text-sidebar-foreground/60 hover:text-sidebar-foreground"
                                            aria-label="New direct message"
                                            onClick={() => setNewDmOpen(true)}
                                        />
                                    }
                                >
                                    <Plus className="h-3.5 w-3.5" />
                                </TooltipTrigger>
                                <TooltipContent side="right">New direct message</TooltipContent>
                            </Tooltip>
                        </div>

                        {dmStatus.type === "unknown" ? (
                            <div className="space-y-1 px-2">
                                {[1, 2].map((i) => (
                                    <Skeleton key={i} className="h-7 w-full rounded-md" />
                                ))}
                            </div>
                        ) : (
                            <div className="space-y-0.5">
                                {dmConversations.map((convo) => {
                                    const otherUserId =
                                        convo.user1Id === user.id ? convo.user2Id : convo.user1Id;
                                    const otherUser = usersById[otherUserId];
                                    const otherName = otherUser?.name ?? "Unknown";
                                    // Deterministic colour from user ID — consistent with MessageItem
                                    const otherAvatarColor = avatarColorForId(otherUserId);
                                    const isActive = !!matchRoute({
                                        to: "/dm/$conversationId",
                                        params: { conversationId: convo.id }
                                    });

                                    // Unread: there is at least one message AND the user
                                    // hasn't read up to the latest message yet.
                                    const myLastReadAt =
                                        convo.user1Id === user.id
                                            ? convo.user1LastReadAt
                                            : convo.user2LastReadAt;
                                    const hasUnread =
                                        convo.lastMessageAt != null &&
                                        (myLastReadAt == null ||
                                            myLastReadAt < convo.lastMessageAt);

                                    return (
                                        <Link
                                            key={convo.id}
                                            to="/dm/$conversationId"
                                            params={{ conversationId: convo.id }}
                                            onClick={onNavigate}
                                            className={[
                                                "flex items-center gap-2 rounded-md px-2 py-1.5 text-sm transition-colors",
                                                isActive
                                                    ? "bg-sidebar-accent text-sidebar-accent-foreground font-medium"
                                                    : "text-sidebar-foreground/80 hover:bg-sidebar-accent/50 hover:text-sidebar-foreground"
                                            ].join(" ")}
                                        >
                                            <Avatar className="h-5 w-5 shrink-0 text-[10px]">
                                                <AvatarFallback
                                                    className={`${otherAvatarColor} text-white`}
                                                >
                                                    {getInitials(otherName)}
                                                </AvatarFallback>
                                            </Avatar>
                                            <span className="truncate flex-1">{otherName}</span>
                                            {hasUnread && !isActive && (
                                                <span className="w-2 h-2 rounded-full bg-primary shrink-0" />
                                            )}
                                        </Link>
                                    );
                                })}
                                {dmConversations.length === 0 && (
                                    <p className="px-2 text-xs text-sidebar-foreground/40 italic">
                                        No conversations yet
                                    </p>
                                )}
                            </div>
                        )}
                    </div>
                </ScrollArea>

                {/* User footer */}
                <div className="shrink-0 border-t p-2">
                    <DropdownMenu>
                        <DropdownMenuTrigger
                            render={
                                <button className="flex w-full items-center gap-2 rounded-md px-2 py-2 text-sm transition-colors hover:bg-sidebar-accent/50" />
                            }
                        >
                            <Avatar className="h-7 w-7 shrink-0 text-xs">
                                <AvatarFallback
                                    style={{
                                        backgroundColor: primaryColor,
                                        color: avatarFg
                                    }}
                                >
                                    {getInitials(displayName ?? user.name)}
                                </AvatarFallback>
                            </Avatar>
                            <span className="flex-1 truncate text-left text-sidebar-foreground font-medium">
                                {displayName ?? user.name}
                            </span>
                            <Settings className="h-4 w-4 shrink-0 text-sidebar-foreground/50" />
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end" side="top" className="w-52">
                            <DropdownMenuItem>
                                <Link
                                    to="/settings/profile"
                                    onClick={onNavigate}
                                    className="flex items-center w-full"
                                >
                                    <Settings className="mr-2 h-4 w-4" />
                                    Profile &amp; Preferences
                                </Link>
                            </DropdownMenuItem>
                            {user.role === "admin" && (
                                <DropdownMenuItem>
                                    <Link
                                        to="/admin"
                                        onClick={onNavigate}
                                        className="flex items-center w-full"
                                    >
                                        <ShieldCheck className="mr-2 h-4 w-4" />
                                        Admin Panel
                                    </Link>
                                </DropdownMenuItem>
                            )}
                            <DropdownMenuSeparator />
                            <DropdownMenuItem
                                onClick={() => void handleSignOut()}
                                className="text-destructive focus:text-destructive"
                            >
                                <LogOut className="mr-2 h-4 w-4" />
                                Sign Out
                            </DropdownMenuItem>
                        </DropdownMenuContent>
                    </DropdownMenu>
                </div>
            </div>

            {/* Create Channel Modal — rendered at sidebar level to keep portal in context */}
            <CreateChannelModal open={createChannelOpen} onOpenChange={setCreateChannelOpen} />

            {/* New DM Modal */}
            <NewDmModal open={newDmOpen} onOpenChange={setNewDmOpen} />
        </TooltipProvider>
    );
}
