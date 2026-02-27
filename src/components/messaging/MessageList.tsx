import { useEffect, useRef, useState, useCallback } from "react";
import { useQuery } from "@rocicorp/zero/react";
import { ChevronDown } from "lucide-react";
import { useZero } from "@/hooks/useZero";
import { queries } from "@/zero/queries";
import { MessageItem } from "@/components/messaging/MessageItem";
import { formatDateSeparator, isSameDay, isWithinThreshold } from "@/lib/format-date";
import { useUserPreferences } from "@/context/UserPreferencesContext";
import { cn } from "@/lib/utils";

// ---------------------------------------------------------------------------
// Props
// ---------------------------------------------------------------------------

interface MessageListProps {
    channelId: string;
    channelName: string;
    currentUserChannelRole: string | null;
    isAdmin: boolean;
}

// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------

export function MessageList({
    channelId,
    channelName,
    currentUserChannelRole,
    isAdmin
}: MessageListProps) {
    const { timeFormat, dateFormat } = useUserPreferences();
    const zero = useZero();
    const currentUserId = zero.userID;

    const [messages, messagesStatus] = useQuery(queries.channelMessages({ channelId }));
    const [users] = useQuery(queries.users());

    const scrollRef = useRef<HTMLDivElement>(null);
    const bottomRef = useRef<HTMLDivElement>(null);
    const wasAtBottomRef = useRef(true);
    const prevMessageCountRef = useRef(messages.length);
    // Tracks whether we've already done the initial scroll so we don't
    // repeat it if the query transitions complete → unknown → complete.
    const hasInitialScrolledRef = useRef(false);

    const [showScrollToBottom, setShowScrollToBottom] = useState(false);
    const [hasNewMessages, setHasNewMessages] = useState(false);

    // Build a userId → name lookup
    const userNameMap = new Map<string, string>(users.map((u) => [u.id, u.name]));

    // Check if the list is scrolled to the bottom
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

    // On initial load, jump to bottom instantly — only once per channel.
    // hasInitialScrolledRef prevents re-scrolling if the query transitions
    // complete → unknown → complete (e.g. on reconnect).
    useEffect(() => {
        if (messagesStatus.type === "complete" && !hasInitialScrolledRef.current) {
            hasInitialScrolledRef.current = true;
            scrollToBottom("instant");
        }
    }, [messagesStatus.type, scrollToBottom]);

    // When new messages arrive
    useEffect(() => {
        const newCount = messages.length;
        const prevCount = prevMessageCountRef.current;
        prevMessageCountRef.current = newCount;

        if (newCount <= prevCount) return; // not a new message (initial load handled above)

        if (wasAtBottomRef.current) {
            // User is at bottom → auto-scroll
            scrollToBottom("smooth");
        } else {
            // User is scrolled up → show indicator
            setShowScrollToBottom(true);
            setHasNewMessages(true);
        }
    }, [messages.length, scrollToBottom]);

    // Track whether the user is at the bottom as they scroll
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
    // Render helpers
    // ---------------------------------------------------------------------------

    if (messagesStatus.type === "unknown") {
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
                {messages.length === 0 && (
                    <div className="flex flex-col items-center justify-center h-full gap-2 text-muted-foreground px-8 text-center">
                        <p className="text-2xl">👋</p>
                        <p className="font-semibold text-foreground">
                            This is the beginning of #{channelName}
                        </p>
                        <p className="text-sm">Say hello!</p>
                    </div>
                )}

                {/* Message rows with date separators */}
                <div className="pb-2">
                    {messages.map((msg, index) => {
                        const prevMsg = index > 0 ? messages[index - 1] : null;

                        // Date separator
                        const showDateSep =
                            !prevMsg || !isSameDay(prevMsg.createdAt, msg.createdAt);

                        // Compact mode: same author, within 5 min
                        const compact =
                            !showDateSep &&
                            prevMsg !== null &&
                            prevMsg.userId === msg.userId &&
                            isWithinThreshold(prevMsg.createdAt, msg.createdAt);

                        const authorId = msg.userId ?? "unknown";
                        const authorName = userNameMap.get(authorId) ?? "Unknown User";

                        return (
                            <div key={msg.id}>
                                {showDateSep && (
                                    <div className="flex items-center gap-3 px-4 py-2">
                                        <div className="flex-1 h-px bg-border" />
                                        <span className="text-xs text-muted-foreground shrink-0">
                                            {formatDateSeparator(msg.createdAt, dateFormat)}
                                        </span>
                                        <div className="flex-1 h-px bg-border" />
                                    </div>
                                )}
                                <MessageItem
                                    message={msg}
                                    authorName={authorName}
                                    compact={compact}
                                    currentUserId={currentUserId}
                                    currentUserChannelRole={currentUserChannelRole}
                                    isAdmin={isAdmin}
                                    timeFormat={timeFormat}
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
