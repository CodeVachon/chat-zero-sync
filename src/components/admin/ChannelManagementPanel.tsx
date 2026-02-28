import { useState } from "react";
import { createServerFn } from "@tanstack/react-start";
import { getRequest } from "@tanstack/react-start/server";
import { useRouter } from "@tanstack/react-router";
import { eq, count } from "drizzle-orm";
import { toast } from "sonner";
import { Archive, ArchiveX, Lock, Globe, MoreHorizontal } from "lucide-react";
import { auth } from "@/lib/auth";
import { db } from "@/db";
import { channels, channelMembers, user as userTable } from "@/db/schema";
import { formatAdminDate } from "@/lib/format-date";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
    DropdownMenu,
    DropdownMenuTrigger,
    DropdownMenuContent,
    DropdownMenuItem
} from "@/components/ui/dropdown-menu";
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
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { Input } from "@/components/ui/input";

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

export interface AdminChannel {
    id: string;
    name: string;
    slug: string;
    isPrivate: boolean;
    isArchived: boolean;
    memberCount: number;
    createdByName: string;
    createdAt: Date;
}

// ---------------------------------------------------------------------------
// Server functions
// ---------------------------------------------------------------------------

export const listAllChannels = createServerFn().handler(async (): Promise<AdminChannel[]> => {
    const request = getRequest();
    const session = await auth.api.getSession({ headers: request.headers });
    if (!session || session.user.role !== "admin") {
        throw new Error("Unauthorized");
    }

    const rows = await db
        .select({
            id: channels.id,
            name: channels.name,
            slug: channels.slug,
            isPrivate: channels.isPrivate,
            isArchived: channels.isArchived,
            createdByName: userTable.name,
            createdAt: channels.createdAt,
            memberCount: count(channelMembers.userId)
        })
        .from(channels)
        .leftJoin(userTable, eq(channels.createdBy, userTable.id))
        .leftJoin(channelMembers, eq(channels.id, channelMembers.channelId))
        .groupBy(channels.id, userTable.name)
        .orderBy(channels.createdAt);

    return rows.map((r) => ({
        ...r,
        createdByName: r.createdByName ?? "Unknown"
    }));
});

export const archiveChannel = createServerFn()
    .inputValidator((id: string) => id)
    .handler(async ({ data: id }) => {
        const request = getRequest();
        const session = await auth.api.getSession({ headers: request.headers });
        if (!session || session.user.role !== "admin") {
            throw new Error("Unauthorized");
        }
        const [ch] = await db
            .select({ slug: channels.slug })
            .from(channels)
            .where(eq(channels.id, id))
            .limit(1);
        if (ch?.slug === "general") {
            throw new Error("Cannot archive the default channel.");
        }
        await db.update(channels).set({ isArchived: true }).where(eq(channels.id, id));
    });

export const unarchiveChannel = createServerFn()
    .inputValidator((id: string) => id)
    .handler(async ({ data: id }) => {
        const request = getRequest();
        const session = await auth.api.getSession({ headers: request.headers });
        if (!session || session.user.role !== "admin") {
            throw new Error("Unauthorized");
        }
        await db.update(channels).set({ isArchived: false }).where(eq(channels.id, id));
    });

// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------

interface ChannelManagementPanelProps {
    channels: AdminChannel[];
}

type DialogAction = "archive" | "unarchive";

export function ChannelManagementPanel({ channels: initialChannels }: ChannelManagementPanelProps) {
    const router = useRouter();
    const [search, setSearch] = useState("");
    const [dialogAction, setDialogAction] = useState<DialogAction | null>(null);
    const [targetChannel, setTargetChannel] = useState<AdminChannel | null>(null);
    const [isLoading, setIsLoading] = useState(false);

    const filtered = initialChannels.filter(
        (ch) =>
            ch.name.toLowerCase().includes(search.toLowerCase()) ||
            ch.slug.toLowerCase().includes(search.toLowerCase())
    );

    function openDialog(action: DialogAction, ch: AdminChannel) {
        setTargetChannel(ch);
        setDialogAction(action);
    }

    function closeDialog() {
        setDialogAction(null);
        setTargetChannel(null);
    }

    async function handleConfirm() {
        if (!targetChannel || !dialogAction) return;
        setIsLoading(true);
        try {
            if (dialogAction === "archive") {
                await archiveChannel({ data: targetChannel.id });
                toast.success(`#${targetChannel.name} archived`);
            } else {
                await unarchiveChannel({ data: targetChannel.id });
                toast.success(`#${targetChannel.name} unarchived`);
            }
            closeDialog();
            await router.invalidate();
        } catch (err) {
            toast.error(err instanceof Error ? err.message : "Action failed");
        } finally {
            setIsLoading(false);
        }
    }

    return (
        <div className="flex flex-col gap-4">
            {/* Search */}
            <Input
                placeholder="Search channels…"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="max-w-sm"
            />

            {/* Table */}
            <div className="rounded-lg border overflow-hidden">
                <table className="w-full text-sm">
                    <thead className="bg-muted/50">
                        <tr>
                            <th className="text-left px-4 py-3 font-medium text-muted-foreground">
                                Channel
                            </th>
                            <th className="text-left px-4 py-3 font-medium text-muted-foreground">
                                Type
                            </th>
                            <th className="text-left px-4 py-3 font-medium text-muted-foreground">
                                Members
                            </th>
                            <th className="text-left px-4 py-3 font-medium text-muted-foreground">
                                Created By
                            </th>
                            <th className="text-left px-4 py-3 font-medium text-muted-foreground">
                                Status
                            </th>
                            <th className="text-left px-4 py-3 font-medium text-muted-foreground">
                                Created
                            </th>
                            <th className="px-4 py-3" />
                        </tr>
                    </thead>
                    <tbody>
                        {filtered.length === 0 && (
                            <tr>
                                <td
                                    colSpan={7}
                                    className="px-4 py-8 text-center text-muted-foreground"
                                >
                                    No channels found.
                                </td>
                            </tr>
                        )}
                        {filtered.map((ch, idx) => {
                            const isGeneral = ch.slug === "general";
                            return (
                                <tr
                                    key={ch.id}
                                    className={idx % 2 === 0 ? "bg-background" : "bg-muted/20"}
                                >
                                    <td className="px-4 py-3">
                                        <span className="font-medium">#{ch.name}</span>
                                    </td>
                                    <td className="px-4 py-3">
                                        {ch.isPrivate ? (
                                            <span className="flex items-center gap-1 text-muted-foreground">
                                                <Lock className="size-3.5" />
                                                Private
                                            </span>
                                        ) : (
                                            <span className="flex items-center gap-1 text-muted-foreground">
                                                <Globe className="size-3.5" />
                                                Public
                                            </span>
                                        )}
                                    </td>
                                    <td className="px-4 py-3 text-muted-foreground">
                                        {ch.memberCount}
                                    </td>
                                    <td className="px-4 py-3 text-muted-foreground">
                                        {ch.createdByName}
                                    </td>
                                    <td className="px-4 py-3">
                                        {ch.isArchived ? (
                                            <Badge variant="secondary">Archived</Badge>
                                        ) : (
                                            <Badge
                                                variant="outline"
                                                className="border-green-500 text-green-600 dark:text-green-400"
                                            >
                                                Active
                                            </Badge>
                                        )}
                                    </td>
                                    <td className="px-4 py-3 text-muted-foreground text-xs">
                                        {formatAdminDate(ch.createdAt)}
                                    </td>
                                    <td className="px-4 py-3 text-right">
                                        <TooltipProvider>
                                            <DropdownMenu>
                                                <DropdownMenuTrigger
                                                    render={
                                                        <Button
                                                            variant="ghost"
                                                            size="sm"
                                                            className="h-7 w-7 p-0"
                                                            aria-label="Actions"
                                                        >
                                                            <MoreHorizontal className="size-4" />
                                                        </Button>
                                                    }
                                                />
                                                <DropdownMenuContent align="end">
                                                    {!ch.isArchived && (
                                                        <>
                                                            {isGeneral ? (
                                                                <Tooltip>
                                                                    <TooltipTrigger
                                                                        render={
                                                                            <DropdownMenuItem
                                                                                disabled
                                                                            />
                                                                        }
                                                                    >
                                                                        <Archive className="size-4" />
                                                                        Archive
                                                                    </TooltipTrigger>
                                                                    <TooltipContent>
                                                                        Cannot archive the default
                                                                        channel
                                                                    </TooltipContent>
                                                                </Tooltip>
                                                            ) : (
                                                                <DropdownMenuItem
                                                                    onClick={() =>
                                                                        openDialog("archive", ch)
                                                                    }
                                                                >
                                                                    <Archive className="size-4" />
                                                                    Archive
                                                                </DropdownMenuItem>
                                                            )}
                                                        </>
                                                    )}
                                                    {ch.isArchived && (
                                                        <DropdownMenuItem
                                                            onClick={() =>
                                                                openDialog("unarchive", ch)
                                                            }
                                                        >
                                                            <ArchiveX className="size-4" />
                                                            Unarchive
                                                        </DropdownMenuItem>
                                                    )}
                                                </DropdownMenuContent>
                                            </DropdownMenu>
                                        </TooltipProvider>
                                    </td>
                                </tr>
                            );
                        })}
                    </tbody>
                </table>
            </div>

            {/* Confirm dialog */}
            {dialogAction && targetChannel && (
                <AlertDialog open onOpenChange={(open) => !open && closeDialog()}>
                    <AlertDialogContent>
                        <AlertDialogHeader>
                            <AlertDialogTitle>
                                {dialogAction === "archive"
                                    ? `Archive #${targetChannel.name}?`
                                    : `Unarchive #${targetChannel.name}?`}
                            </AlertDialogTitle>
                            <AlertDialogDescription>
                                {dialogAction === "archive"
                                    ? "This channel will be hidden from the sidebar and no new messages can be sent. Existing messages are preserved. You can unarchive it later."
                                    : "This channel will be restored and visible to members again."}
                            </AlertDialogDescription>
                        </AlertDialogHeader>
                        <AlertDialogFooter>
                            <AlertDialogCancel onClick={closeDialog} disabled={isLoading}>
                                Cancel
                            </AlertDialogCancel>
                            <AlertDialogAction
                                variant={dialogAction === "archive" ? "destructive" : "default"}
                                onClick={() => void handleConfirm()}
                                disabled={isLoading}
                            >
                                {isLoading
                                    ? "Please wait…"
                                    : dialogAction === "archive"
                                      ? "Archive Channel"
                                      : "Unarchive Channel"}
                            </AlertDialogAction>
                        </AlertDialogFooter>
                    </AlertDialogContent>
                </AlertDialog>
            )}
        </div>
    );
}
