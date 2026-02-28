import { useState } from "react";
import { createFileRoute, Link, useRouter } from "@tanstack/react-router";
import { useQuery } from "@rocicorp/zero/react";

import { Hash, Search } from "lucide-react";
import { useZero } from "@/hooks/useZero";
import { newUUID } from "@/lib/utils";
import { mutators } from "@/zero/mutators";
import { queries } from "@/zero/queries";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";

export const Route = createFileRoute("/_app/channels/browse")({
    component: BrowseChannels
});

function BrowseChannels() {
    const zero = useZero();
    const router = useRouter();

    const [channels] = useQuery(queries.channels());
    // Real membership data from Zero — updates live as joins are confirmed.
    // This is the source of truth for the Join/View button state.
    const [myMemberships] = useQuery(queries.myChannelMemberships());
    const [search, setSearch] = useState("");
    const [joiningId, setJoiningId] = useState<string | null>(null);
    const [joinError, setJoinError] = useState<string | null>(null);

    const publicChannels = channels
        .filter((ch) => !ch.isPrivate && !ch.isArchived)
        .filter(
            (ch) =>
                search.trim() === "" ||
                ch.name.toLowerCase().includes(search.toLowerCase()) ||
                (ch.description ?? "").toLowerCase().includes(search.toLowerCase())
        );

    // Derive the set of channel IDs the user is already a member of
    const memberChannelIds = new Set(myMemberships.map((m) => m.channelId));

    const handleJoin = async (channelId: string) => {
        setJoiningId(channelId);
        setJoinError(null);
        try {
            await zero.mutate(mutators.channels.join({ channelId, memberId: newUUID() }));
            // Navigate to the channel after a successful join
            await router.navigate({
                to: "/channels/$channelId",
                params: { channelId }
            });
        } catch (err) {
            setJoinError(err instanceof Error ? err.message : "Failed to join channel");
        } finally {
            setJoiningId(null);
        }
    };

    return (
        <div className="flex flex-1 flex-col overflow-auto">
            {/* Header */}
            <div className="shrink-0 border-b px-6 py-4">
                <h1 className="text-xl font-semibold mb-1">Browse channels</h1>
                <p className="text-muted-foreground text-sm">
                    Explore public channels in your workspace and join the ones that interest you.
                </p>
            </div>

            {/* Search */}
            <div className="shrink-0 px-6 py-3 border-b">
                <div className="relative max-w-md">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                    <Input
                        className="pl-9"
                        placeholder="Search channels…"
                        value={search}
                        onChange={(e) => setSearch(e.target.value)}
                    />
                </div>
            </div>

            {joinError && (
                <div className="shrink-0 px-6 py-2 bg-destructive/10 text-destructive text-sm">
                    {joinError}
                </div>
            )}

            {/* Channel list */}
            <div className="flex-1 overflow-auto px-6 py-4">
                {publicChannels.length === 0 ? (
                    <div className="flex flex-col items-center justify-center py-16 text-muted-foreground gap-2">
                        <Hash className="h-10 w-10 opacity-20" />
                        <p className="text-sm">
                            {search ? "No channels match your search" : "No public channels yet"}
                        </p>
                    </div>
                ) : (
                    <div className="grid gap-2 max-w-2xl">
                        {publicChannels.map((ch) => {
                            const isMember = memberChannelIds.has(ch.id);

                            return (
                                <div
                                    key={ch.id}
                                    className="flex items-start gap-3 rounded-lg border p-4 hover:bg-accent/30 transition-colors"
                                >
                                    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md bg-muted text-muted-foreground">
                                        <Hash className="h-4 w-4" />
                                    </div>
                                    <div className="flex-1 min-w-0">
                                        <div className="flex items-center gap-2">
                                            <span className="font-medium truncate">{ch.name}</span>
                                            {ch.isPrivate && (
                                                <Badge variant="secondary" className="text-[10px]">
                                                    Private
                                                </Badge>
                                            )}
                                        </div>
                                        {ch.description && (
                                            <p className="text-muted-foreground text-sm mt-0.5 line-clamp-2">
                                                {ch.description}
                                            </p>
                                        )}
                                    </div>
                                    <div className="shrink-0">
                                        {isMember ? (
                                            <Link
                                                to="/channels/$channelId"
                                                params={{ channelId: ch.id }}
                                            >
                                                <Button variant="outline" size="sm">
                                                    View
                                                </Button>
                                            </Link>
                                        ) : (
                                            <Button
                                                size="sm"
                                                onClick={() => void handleJoin(ch.id)}
                                                disabled={joiningId === ch.id}
                                            >
                                                {joiningId === ch.id ? "Joining…" : "Join"}
                                            </Button>
                                        )}
                                    </div>
                                </div>
                            );
                        })}
                    </div>
                )}
            </div>
        </div>
    );
}
