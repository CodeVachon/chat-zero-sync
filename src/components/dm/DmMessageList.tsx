import { useEffect, useRef, useState, useCallback } from "react";
import { useQuery } from "@rocicorp/zero/react";
import { ChevronDown } from "lucide-react";
import { useZero } from "@/hooks/useZero";
import { queries } from "@/zero/queries";
import { mutators } from "@/zero/mutators";
import { MessageItem } from "@/components/messaging/MessageItem";
import type { MessageItemData } from "@/components/messaging/MessageItem";
import { formatDateSeparator, isSameDay, isWithinThreshold } from "@/lib/format-date";
import { useUserPreferences } from "@/context/UserPreferencesContext";
import { cn } from "@/lib/utils";

// ---------------------------------------------------------------------------
// Props
// ---------------------------------------------------------------------------

interface DmMessageListProps {
    conversationId: string;
}

// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------

export function DmMessageList({ conversationId }: DmMessageListProps) {
    const { timeFormat, dateFormat } = useUserPreferences();
    const zero = useZero();
    const currentUserId = zero.userID;

    const [directMessages, dmStatus] = useQuery(queries.directMessages({ conversationId }));
    const [users] = useQuery(queries.users());

    const scrollRef = useRef<HTMLDivElement>(null);
    const bottomRef = useRef<HTMLDivElement>(null);
    const wasAtBottomRef = useRef(true);
    const prevMessageCountRef = useRef(directMessages.length);

    const [showScrollToBottom, setShowScrollToBottom] = useState(false);
    const [hasNewMessages, setHasNewMessages] = useState(false);

    // Build a userId → name lookup
    const userNameMap = new Map<string, string>(users.map((u) => [u.id, u.name]));

    // Check if the list is scrolled near the bottom
    const isAtBottom = useCallback(() => {
        const el = scrollRef.current;
        if (!el) return true;
        return el.scrollHeight - el.scrollTop - el.clientHeight < 80;
    }, []);

    const scrollToBottom = useCallback((behavior: ScrollBehavior = "smooth") => {
        bottomRef.current?.scrollIntoView({ behavior });
        setShowScrollToBottom(false);
        setHasNewMessages(false);
    }, []);

    // On initial load (and on conversation change), jump to bottom and mark as read.
    // conversationId is included so navigation to a different DM always scrolls and
    // clears the unread indicator even if Zero's status is already "complete".
    useEffect(() => {
        if (dmStatus.type === "complete") {
            scrollToBottom("instant");
            void zero.mutate(mutators.dmConversations.updateLastRead({ conversationId }));
        }
    }, [dmStatus.type, conversationId, scrollToBottom, zero]);

    // When new messages arrive
    useEffect(() => {
        const newCount = directMessages.length;
        const prevCount = prevMessageCountRef.current;
        prevMessageCountRef.current = newCount;

        if (newCount <= prevCount) return;

        if (wasAtBottomRef.current) {
            scrollToBottom("smooth");
            // Mark as read when new messages arrive and we're at bottom
            void zero.mutate(mutators.dmConversations.updateLastRead({ conversationId }));
        } else {
            setShowScrollToBottom(true);
            setHasNewMessages(true);
        }
    }, [directMessages.length, scrollToBottom, zero, conversationId]);

    const handleScroll = useCallback(() => {
        const atBottom = isAtBottom();
        wasAtBottomRef.current = atBottom;
        if (atBottom) {
            setShowScrollToBottom(false);
            setHasNewMessages(false);
        } else {
            setShowScrollToBottom(true);
        }
    }, [isAtBottom]);

    // ---------------------------------------------------------------------------
    // Render
    // ---------------------------------------------------------------------------

    if (dmStatus.type === "unknown") {
        return (
            <div className="flex flex-1 items-center justify-center">
                <span className="text-muted-foreground text-sm animate-pulse">Loading…</span>
            </div>
        );
    }

    return (
        <div className="relative flex flex-1 flex-col overflow-hidden">
            <div ref={scrollRef} className="flex-1 overflow-y-auto" onScroll={handleScroll}>
                {/* Empty state */}
                {directMessages.length === 0 && (
                    <div className="flex flex-col items-center justify-center h-full gap-2 text-muted-foreground px-8 text-center">
                        <p className="text-2xl">💬</p>
                        <p className="text-sm">Send a message to start the conversation</p>
                    </div>
                )}

                {/* Message rows with date separators */}
                <div className="pb-2">
                    {directMessages.map((dm, index) => {
                        const prevDm = index > 0 ? directMessages[index - 1] : null;

                        const showDateSep = !prevDm || !isSameDay(prevDm.createdAt, dm.createdAt);

                        const compact =
                            !showDateSep &&
                            prevDm !== null &&
                            prevDm.senderId === dm.senderId &&
                            isWithinThreshold(prevDm.createdAt, dm.createdAt);

                        const authorId = dm.senderId ?? "unknown";
                        const authorName = userNameMap.get(authorId) ?? "Unknown User";

                        // Map DM fields to MessageItemData shape (senderId → userId)
                        const messageData: MessageItemData = {
                            id: dm.id,
                            userId: dm.senderId,
                            content: dm.content,
                            isDeleted: dm.isDeleted,
                            createdAt: dm.createdAt,
                            updatedAt: dm.updatedAt
                        };

                        return (
                            <div key={dm.id}>
                                {showDateSep && (
                                    <div className="flex items-center gap-3 px-4 py-2">
                                        <div className="flex-1 h-px bg-border" />
                                        <span className="text-xs text-muted-foreground shrink-0">
                                            {formatDateSeparator(dm.createdAt, dateFormat)}
                                        </span>
                                        <div className="flex-1 h-px bg-border" />
                                    </div>
                                )}
                                <MessageItem
                                    message={messageData}
                                    authorName={authorName}
                                    compact={compact}
                                    currentUserId={currentUserId}
                                    currentUserChannelRole={null}
                                    isAdmin={false}
                                    timeFormat={timeFormat}
                                    messageType="dm"
                                />
                            </div>
                        );
                    })}
                    <div ref={bottomRef} />
                </div>
            </div>

            {/* Scroll to bottom button */}
            {showScrollToBottom && (
                <button
                    type="button"
                    onClick={() => scrollToBottom("smooth")}
                    className={cn(
                        "absolute bottom-4 left-1/2 -translate-x-1/2 flex items-center gap-1.5",
                        "bg-primary text-primary-foreground text-xs font-medium px-3 py-1.5 rounded-full",
                        "shadow-md hover:opacity-90 transition-opacity z-10"
                    )}
                >
                    <ChevronDown className="h-3.5 w-3.5" />
                    {hasNewMessages ? "New messages" : "Jump to bottom"}
                </button>
            )}
        </div>
    );
}
