import { useState, useMemo } from "react";
import DOMPurify from "dompurify";
import { generateHTML } from "@tiptap/html";
import StarterKit from "@tiptap/starter-kit";
import Underline from "@tiptap/extension-underline";
import CodeBlockLowlight from "@tiptap/extension-code-block-lowlight";
import Link from "@tiptap/extension-link";
import Mention from "@tiptap/extension-mention";
import type { JSONContent } from "@tiptap/react";
import { lowlight } from "@/lib/lowlight";
import { Pencil, Trash2 } from "lucide-react";
import { useZero } from "@/hooks/useZero";
import { mutators } from "@/zero/mutators";
import { EditMessageComposer } from "@/components/messaging/EditMessageComposer";
import { formatMessageTime } from "@/lib/format-date";
import { cn } from "@/lib/utils";
import { getInitials, avatarColorForId } from "@/lib/avatar-utils";

// ---------------------------------------------------------------------------
// Extensions list for generateHTML — must match the editor extensions
// ---------------------------------------------------------------------------

const htmlExtensions = [
    StarterKit.configure({ codeBlock: false, link: false, underline: false }),
    Underline,
    CodeBlockLowlight.configure({ lowlight }),
    Link.configure({ openOnClick: false }),
    Mention.configure({ HTMLAttributes: { class: "mention" } })
];

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

export interface MessageItemData {
    id: string;
    userId: string | null | undefined;
    content: unknown;
    isDeleted: boolean;
    createdAt: number;
    updatedAt: number;
}

interface MessageItemProps {
    message: MessageItemData;
    authorName: string;
    /** When true, hide the avatar and name (compact / grouped mode) */
    compact: boolean;
    currentUserId: string;
    /** "member" | "owner" — current user's role in the channel */
    currentUserChannelRole: string | null;
    isAdmin: boolean;
    timeFormat?: "12h" | "24h";
    /** Controls which mutator is used for edit/delete. Defaults to "channel". */
    messageType?: "channel" | "dm";
}

// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------

export function MessageItem({
    message,
    authorName,
    compact,
    currentUserId,
    currentUserChannelRole,
    isAdmin,
    timeFormat = "12h",
    messageType = "channel"
}: MessageItemProps) {
    const zero = useZero();
    const [isEditing, setIsEditing] = useState(false);
    const [isHovered, setIsHovered] = useState(false);

    const isOwn = message.userId === currentUserId;
    const canEdit = isOwn && !message.isDeleted;
    // In DM mode only the sender can delete; in channel mode owner/admin can also delete
    const canDelete =
        !message.isDeleted &&
        (isOwn || (messageType === "channel" && (currentUserChannelRole === "owner" || isAdmin)));

    const userId = message.userId ?? "unknown";

    const htmlContent = useMemo(() => {
        if (message.isDeleted) return null;
        let raw: string;
        try {
            raw = generateHTML(message.content as JSONContent, htmlExtensions);
        } catch {
            return "<p><em>Unable to render message content.</em></p>";
        }
        // Sanitize before injecting into the DOM. DOMPurify requires a browser
        // environment so we skip it during SSR (where XSS is not a risk).
        if (typeof window === "undefined") return raw;
        return DOMPurify.sanitize(raw, {
            ALLOWED_TAGS: [
                "p",
                "strong",
                "em",
                "s",
                "u",
                "code",
                "pre",
                "ul",
                "ol",
                "li",
                "blockquote",
                "a",
                "span",
                "br",
                "h1",
                "h2",
                "h3",
                "h4",
                "h5",
                "h6"
            ],
            ALLOWED_ATTR: ["href", "target", "rel", "class", "data-mention-id", "data-type"]
        });
    }, [message.content, message.isDeleted]);

    const handleDelete = async () => {
        try {
            if (messageType === "dm") {
                await zero.mutate(mutators.directMessages.delete({ id: message.id }));
            } else {
                await zero.mutate(mutators.messages.delete({ id: message.id }));
            }
        } catch (err) {
            // Optimistic update will be rolled back by Zero automatically.
            // Log the error so it's visible in dev tools.
            console.error("Failed to delete message:", err);
        }
    };

    const wasEdited = !message.isDeleted && message.updatedAt > message.createdAt + 1000;

    return (
        <div
            className={cn(
                "group relative flex gap-3 px-4 py-0.5 hover:bg-accent/30 transition-colors",
                !compact && "pt-2"
            )}
            onMouseEnter={() => setIsHovered(true)}
            onMouseLeave={() => setIsHovered(false)}
        >
            {/* Avatar column */}
            <div className="w-9 shrink-0">
                {!compact ? (
                    <div
                        className={cn(
                            "w-9 h-9 rounded-full flex items-center justify-center text-white text-xs font-semibold select-none",
                            avatarColorForId(userId)
                        )}
                    >
                        {getInitials(authorName)}
                    </div>
                ) : (
                    /* compact: show timestamp on hover */
                    <span
                        className={cn(
                            "text-[10px] text-muted-foreground leading-none mt-1 block text-right transition-opacity",
                            isHovered ? "opacity-100" : "opacity-0"
                        )}
                    >
                        {formatMessageTime(message.createdAt, timeFormat).replace(/ (AM|PM)/, "")}
                    </span>
                )}
            </div>

            {/* Message body */}
            <div className="flex-1 min-w-0">
                {!compact && (
                    <div className="flex items-baseline gap-2 mb-0.5">
                        <span className="font-semibold text-sm leading-none">{authorName}</span>
                        <span className="text-xs text-muted-foreground leading-none">
                            {formatMessageTime(message.createdAt, timeFormat)}
                        </span>
                        {wasEdited && (
                            <span className="text-[10px] text-muted-foreground">(edited)</span>
                        )}
                    </div>
                )}

                {message.isDeleted ? (
                    <p className="text-sm text-muted-foreground italic">This message was deleted</p>
                ) : isEditing ? (
                    <EditMessageComposer
                        messageId={message.id}
                        initialContent={message.content as JSONContent}
                        onCancel={() => setIsEditing(false)}
                        onSaved={() => setIsEditing(false)}
                        messageType={messageType}
                    />
                ) : (
                    <div
                        className="prose prose-sm dark:prose-invert max-w-none [&_.mention]:font-medium [&_.mention]:text-primary"
                        // eslint-disable-next-line react/no-danger
                        dangerouslySetInnerHTML={{ __html: htmlContent ?? "" }}
                    />
                )}

                {compact && wasEdited && !message.isDeleted && !isEditing && (
                    <span className="text-[10px] text-muted-foreground">(edited)</span>
                )}
            </div>

            {/* Hover action buttons */}
            {(canEdit || canDelete) && !isEditing && isHovered && (
                <div className="absolute right-4 top-1 flex items-center gap-0.5 bg-background border rounded shadow-sm px-1 py-0.5">
                    {canEdit && (
                        <button
                            type="button"
                            className="p-1 rounded text-muted-foreground hover:text-foreground hover:bg-accent transition-colors"
                            title="Edit message"
                            onClick={() => setIsEditing(true)}
                        >
                            <Pencil className="h-3.5 w-3.5" />
                        </button>
                    )}
                    {canDelete && (
                        <button
                            type="button"
                            className="p-1 rounded text-muted-foreground hover:text-destructive hover:bg-destructive/10 transition-colors"
                            title="Delete message"
                            onClick={() => void handleDelete()}
                        >
                            <Trash2 className="h-3.5 w-3.5" />
                        </button>
                    )}
                </div>
            )}
        </div>
    );
}
