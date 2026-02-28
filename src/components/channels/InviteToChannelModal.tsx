import { useState, useId } from "react";
import { useQuery } from "@rocicorp/zero/react";
import { useZero } from "@/hooks/useZero";
import { newUUID } from "@/lib/utils";
import { mutators } from "@/zero/mutators";
import { queries } from "@/zero/queries";
import {
    Dialog,
    DialogContent,
    DialogHeader,
    DialogTitle,
    DialogFooter,
    DialogDescription
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Badge } from "@/components/ui/badge";
import { getInitials } from "@/lib/avatar-utils";

// ---------------------------------------------------------------------------
// Props
// ---------------------------------------------------------------------------

interface InviteToChannelModalProps {
    channelId: string;
    channelName: string;
    existingMemberIds: string[];
    open: boolean;
    onOpenChange: (open: boolean) => void;
}

// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------

export function InviteToChannelModal({
    channelId,
    channelName,
    existingMemberIds,
    open,
    onOpenChange
}: InviteToChannelModalProps) {
    const zero = useZero();
    const searchId = useId();

    const [allUsers] = useQuery(queries.users());
    const [search, setSearch] = useState("");
    const [selected, setSelected] = useState<Set<string>>(new Set());
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [error, setError] = useState<string | null>(null);

    const existingSet = new Set(existingMemberIds);
    const invitable = allUsers.filter(
        (u) =>
            !existingSet.has(u.id) &&
            (search.trim() === "" || u.name.toLowerCase().includes(search.toLowerCase()))
    );

    const toggleUser = (userId: string) => {
        setSelected((prev) => {
            const next = new Set(prev);
            if (next.has(userId)) next.delete(userId);
            else next.add(userId);
            return next;
        });
    };

    const handleSubmit = async () => {
        if (selected.size === 0 || isSubmitting) return;
        setIsSubmitting(true);
        setError(null);

        try {
            await Promise.all(
                [...selected].map((userId) =>
                    zero.mutate(
                        mutators.channels.invite({
                            channelId,
                            userId,
                            memberId: newUUID()
                        })
                    )
                )
            );
            onOpenChange(false);
            setSelected(new Set());
            setSearch("");
        } catch (err) {
            setError(err instanceof Error ? err.message : "Failed to invite users");
        } finally {
            setIsSubmitting(false);
        }
    };

    const handleOpenChange = (nextOpen: boolean) => {
        if (!isSubmitting) {
            onOpenChange(nextOpen);
            if (!nextOpen) {
                setSelected(new Set());
                setSearch("");
                setError(null);
            }
        }
    };

    return (
        <Dialog open={open} onOpenChange={handleOpenChange}>
            <DialogContent className="sm:max-w-md">
                <DialogHeader>
                    <DialogTitle>Invite people to #{channelName}</DialogTitle>
                    <DialogDescription>
                        Search for workspace members to add to this channel.
                    </DialogDescription>
                </DialogHeader>

                <div className="flex flex-col gap-3">
                    <Input
                        id={searchId}
                        placeholder="Search by name…"
                        value={search}
                        onChange={(e) => setSearch(e.target.value)}
                        autoFocus
                    />

                    {selected.size > 0 && (
                        <div className="flex flex-wrap gap-1">
                            {[...selected].map((userId) => {
                                const u = allUsers.find((x) => x.id === userId);
                                if (!u) return null;
                                return (
                                    <Badge
                                        key={userId}
                                        variant="secondary"
                                        className="cursor-pointer"
                                        onClick={() => toggleUser(userId)}
                                    >
                                        {u.name} ×
                                    </Badge>
                                );
                            })}
                        </div>
                    )}

                    <ScrollArea className="h-56 rounded-md border">
                        {invitable.length === 0 ? (
                            <div className="flex h-full items-center justify-center text-muted-foreground text-sm py-8">
                                No users found
                            </div>
                        ) : (
                            <div className="flex flex-col p-1">
                                {invitable.map((u) => (
                                    <button
                                        key={u.id}
                                        type="button"
                                        onClick={() => toggleUser(u.id)}
                                        className={[
                                            "flex items-center gap-3 rounded-md px-3 py-2 text-sm transition-colors text-left",
                                            selected.has(u.id)
                                                ? "bg-primary/10 text-primary"
                                                : "hover:bg-accent"
                                        ].join(" ")}
                                    >
                                        <Avatar className="h-7 w-7 shrink-0 text-xs">
                                            <AvatarFallback className="bg-muted">
                                                {getInitials(u.name)}
                                            </AvatarFallback>
                                        </Avatar>
                                        <span className="flex-1 truncate font-medium">
                                            {u.name}
                                        </span>
                                        {selected.has(u.id) && (
                                            <span className="text-primary text-xs font-semibold">
                                                ✓
                                            </span>
                                        )}
                                    </button>
                                ))}
                            </div>
                        )}
                    </ScrollArea>
                </div>

                {error && <p className="text-destructive text-sm">{error}</p>}

                <DialogFooter>
                    <Button
                        variant="outline"
                        onClick={() => handleOpenChange(false)}
                        disabled={isSubmitting}
                    >
                        Cancel
                    </Button>
                    <Button
                        onClick={() => void handleSubmit()}
                        disabled={selected.size === 0 || isSubmitting}
                    >
                        {isSubmitting
                            ? "Inviting…"
                            : `Add ${selected.size > 0 ? selected.size : ""} ${selected.size === 1 ? "person" : "people"}`}
                    </Button>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    );
}
