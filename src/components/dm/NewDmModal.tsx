import { useState, useCallback } from "react";
import { useRouter } from "@tanstack/react-router";
import { nanoid } from "nanoid";
import { useQuery } from "@rocicorp/zero/react";
import { Search } from "lucide-react";
import { useZero } from "@/hooks/useZero";
import { mutators } from "@/zero/mutators";
import { queries } from "@/zero/queries";
import {
    Dialog,
    DialogContent,
    DialogHeader,
    DialogTitle,
    DialogDescription
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import { getInitials, avatarColorForId } from "@/lib/avatar-utils";

// ---------------------------------------------------------------------------
// Props
// ---------------------------------------------------------------------------

interface NewDmModalProps {
    open: boolean;
    onOpenChange: (open: boolean) => void;
}

// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------

export function NewDmModal({ open, onOpenChange }: NewDmModalProps) {
    const router = useRouter();
    const zero = useZero();
    const currentUserId = zero.userID;

    const [users] = useQuery(queries.users());
    const [conversations] = useQuery(queries.dmConversations());

    const [search, setSearch] = useState("");
    const [selectedIndex, setSelectedIndex] = useState(0);
    const [isNavigating, setIsNavigating] = useState(false);

    // Filter: exclude self, match search
    const filteredUsers = users.filter(
        (u) =>
            u.id !== currentUserId &&
            (search.trim() === "" || u.name.toLowerCase().includes(search.toLowerCase()))
    );

    const handleSelectUser = useCallback(
        async (otherUserId: string) => {
            if (isNavigating) return;
            setIsNavigating(true);

            try {
                // Check if a conversation already exists (user1 < user2 ordering)
                const [u1, u2] = [currentUserId, otherUserId].sort();
                const existing = conversations.find((c) => c.user1Id === u1 && c.user2Id === u2);

                let conversationId: string;

                if (existing) {
                    conversationId = existing.id;
                } else {
                    conversationId = nanoid();
                    await zero.mutate(
                        mutators.dmConversations.create({
                            id: conversationId,
                            otherUserId
                        })
                    );
                }

                onOpenChange(false);
                setSearch("");
                setSelectedIndex(0);
                await router.navigate({
                    to: "/dm/$conversationId",
                    params: { conversationId }
                });
            } finally {
                setIsNavigating(false);
            }
        },
        [zero, router, currentUserId, conversations, onOpenChange, isNavigating]
    );

    const handleKeyDown = (e: React.KeyboardEvent) => {
        if (e.key === "ArrowDown") {
            e.preventDefault();
            setSelectedIndex((i) => Math.min(i + 1, filteredUsers.length - 1));
        } else if (e.key === "ArrowUp") {
            e.preventDefault();
            setSelectedIndex((i) => Math.max(i - 1, 0));
        } else if (e.key === "Enter") {
            e.preventDefault();
            const user = filteredUsers[selectedIndex];
            if (user) void handleSelectUser(user.id);
        }
    };

    const handleOpenChange = (nextOpen: boolean) => {
        if (!isNavigating) {
            onOpenChange(nextOpen);
            if (!nextOpen) {
                setSearch("");
                setSelectedIndex(0);
            }
        }
    };

    return (
        <Dialog open={open} onOpenChange={handleOpenChange}>
            <DialogContent className="sm:max-w-sm p-0 overflow-hidden">
                <DialogHeader className="px-4 pt-4 pb-0">
                    <DialogTitle>New Direct Message</DialogTitle>
                    <DialogDescription>Search for a workspace member to message</DialogDescription>
                </DialogHeader>

                {/* Search input */}
                <div className="px-4 pt-3 pb-2">
                    <div className="relative">
                        <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground pointer-events-none" />
                        <Input
                            autoFocus
                            placeholder="Search by name…"
                            value={search}
                            onChange={(e) => {
                                setSearch(e.target.value);
                                setSelectedIndex(0);
                            }}
                            onKeyDown={handleKeyDown}
                            className="pl-8"
                        />
                    </div>
                </div>

                {/* User list */}
                <div className="max-h-72 overflow-y-auto pb-2">
                    {filteredUsers.length === 0 ? (
                        <p className="px-4 py-3 text-sm text-muted-foreground text-center">
                            No users found
                        </p>
                    ) : (
                        filteredUsers.map((user, index) => (
                            <button
                                key={user.id}
                                type="button"
                                disabled={isNavigating}
                                onClick={() => void handleSelectUser(user.id)}
                                className={cn(
                                    "flex items-center gap-3 w-full px-4 py-2.5 text-sm transition-colors",
                                    index === selectedIndex
                                        ? "bg-accent text-accent-foreground"
                                        : "hover:bg-accent/50"
                                )}
                                onMouseEnter={() => setSelectedIndex(index)}
                            >
                                <div
                                    className={cn(
                                        "w-8 h-8 rounded-full flex items-center justify-center text-white text-xs font-semibold shrink-0",
                                        avatarColorForId(user.id)
                                    )}
                                >
                                    {getInitials(user.name)}
                                </div>
                                <span className="truncate">{user.name}</span>
                            </button>
                        ))
                    )}
                </div>
            </DialogContent>
        </Dialog>
    );
}
