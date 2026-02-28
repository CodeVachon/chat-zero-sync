import { useCallback, useRef, useState } from "react";
import { useEditor, EditorContent, ReactRenderer } from "@tiptap/react";
import type { JSONContent } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import Underline from "@tiptap/extension-underline";
import CodeBlockLowlight from "@tiptap/extension-code-block-lowlight";
import Mention from "@tiptap/extension-mention";
import Placeholder from "@tiptap/extension-placeholder";
import Link from "@tiptap/extension-link";
import type { SuggestionProps, SuggestionKeyDownProps } from "@tiptap/suggestion";
import { lowlight } from "@/lib/lowlight";
import { nanoid } from "nanoid";
import {
    Bold,
    Italic,
    Underline as UnderlineIcon,
    Strikethrough,
    Code,
    List,
    ListOrdered,
    Quote,
    Send,
    Smile
} from "lucide-react";
import { useQuery } from "@rocicorp/zero/react";
import { useZero } from "@/hooks/useZero";
import { mutators } from "@/zero/mutators";
import { queries } from "@/zero/queries";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

interface MentionUser {
    id: string;
    name: string;
}

/**
 * Discriminated union — channel mode requires channelId + channelName;
 * DM mode requires conversationId.
 */
type MessageComposerProps =
    | {
          mode?: "channel";
          channelId: string;
          channelName: string;
          conversationId?: never;
          placeholder?: string;
          disabled?: boolean;
      }
    | {
          mode: "dm";
          conversationId: string;
          channelId?: never;
          channelName?: never;
          placeholder?: string;
          disabled?: boolean;
      };

// ---------------------------------------------------------------------------
// Mention suggestion list component
// ---------------------------------------------------------------------------

interface MentionListProps extends SuggestionProps<MentionUser> {
    items: MentionUser[];
}

interface MentionListRef {
    onKeyDown: (props: SuggestionKeyDownProps) => boolean;
}

function MentionList(
    props: MentionListProps & { ref: React.Ref<MentionListRef> }
): React.ReactElement {
    const [selectedIndex, setSelectedIndex] = useState(0);
    const { items, command, ref } = props;

    const selectItem = useCallback(
        (index: number) => {
            const item = items[index];
            if (item) {
                command({ id: item.id, label: item.name });
            }
        },
        [items, command]
    );

    // Expose keyboard handler to TipTap
    if (typeof ref === "function") {
        ref({
            onKeyDown: ({ event }: SuggestionKeyDownProps) => {
                if (event.key === "ArrowUp") {
                    setSelectedIndex((i) => (i - 1 + items.length) % items.length);
                    return true;
                }
                if (event.key === "ArrowDown") {
                    setSelectedIndex((i) => (i + 1) % items.length);
                    return true;
                }
                if (event.key === "Enter") {
                    selectItem(selectedIndex);
                    return true;
                }
                return false;
            }
        });
    } else if (ref && typeof ref === "object" && "current" in ref) {
        (ref as React.MutableRefObject<MentionListRef>).current = {
            onKeyDown: ({ event }: SuggestionKeyDownProps) => {
                if (event.key === "ArrowUp") {
                    setSelectedIndex((i) => (i - 1 + items.length) % items.length);
                    return true;
                }
                if (event.key === "ArrowDown") {
                    setSelectedIndex((i) => (i + 1) % items.length);
                    return true;
                }
                if (event.key === "Enter") {
                    selectItem(selectedIndex);
                    return true;
                }
                return false;
            }
        };
    }

    if (items.length === 0) {
        return (
            <div className="bg-popover border rounded-md p-2 text-sm text-muted-foreground">
                No results
            </div>
        );
    }

    return (
        <div className="bg-popover border rounded-md shadow-md overflow-hidden min-w-[160px]">
            {items.map((item, index) => (
                <button
                    key={item.id}
                    className={cn(
                        "w-full text-left px-3 py-1.5 text-sm hover:bg-accent transition-colors",
                        index === selectedIndex && "bg-accent"
                    )}
                    onClick={() => selectItem(index)}
                >
                    @{item.name}
                </button>
            ))}
        </div>
    );
}

// ---------------------------------------------------------------------------
// Simple emoji panel
// ---------------------------------------------------------------------------

const COMMON_EMOJIS = [
    "😀",
    "😂",
    "😍",
    "🤔",
    "👍",
    "👎",
    "🎉",
    "🔥",
    "❤️",
    "😎",
    "🙏",
    "💯",
    "✅",
    "❌",
    "⚡",
    "🚀"
];

// ---------------------------------------------------------------------------
// Toolbar button
// ---------------------------------------------------------------------------

interface ToolbarButtonProps {
    onClick: () => void;
    active?: boolean;
    title: string;
    children: React.ReactNode;
}

function ToolbarButton({ onClick, active, title, children }: ToolbarButtonProps) {
    return (
        <button
            type="button"
            onMouseDown={(e) => {
                e.preventDefault();
                onClick();
            }}
            title={title}
            className={cn(
                "p-1 rounded text-muted-foreground hover:text-foreground hover:bg-accent transition-colors",
                active && "bg-accent text-foreground"
            )}
        >
            {children}
        </button>
    );
}

// ---------------------------------------------------------------------------
// Main component
// ---------------------------------------------------------------------------

export function MessageComposer(props: MessageComposerProps) {
    const { mode = "channel", disabled, placeholder } = props;

    const zero = useZero();
    const [channelMembers] = useQuery(
        queries.channelMembers({ channelId: mode === "channel" ? (props.channelId ?? "") : "" })
    );
    const [users] = useQuery(queries.users());
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [showEmoji, setShowEmoji] = useState(false);
    const [submitError, setSubmitError] = useState<string | null>(null);

    // Use a ref so the mention suggestion closure always has fresh candidate data
    // without requiring the editor to be re-created
    const mentionCandidatesRef = useRef<MentionUser[]>([]);

    // In DM mode, all workspace users are mention candidates.
    // In channel mode, only members of the channel are mention candidates.
    if (mode === "dm") {
        mentionCandidatesRef.current = users.map((u) => ({ id: u.id, name: u.name }));
    } else {
        mentionCandidatesRef.current = channelMembers
            .map((m) => {
                const user = users.find((u) => u.id === m.userId);
                return user ? { id: user.id, name: user.name } : null;
            })
            .filter((u): u is MentionUser => u !== null);
    }

    const resolvedPlaceholder =
        placeholder ?? (mode === "channel" ? `Message #${props.channelName}` : "Send a message…");

    // Extract stable IDs outside the callback so TypeScript can narrow them correctly
    const channelId = mode === "channel" ? props.channelId : undefined;
    const conversationId = mode === "dm" ? props.conversationId : undefined;

    const handleSubmit = useCallback(
        async (content: JSONContent) => {
            if (isSubmitting) return;
            setIsSubmitting(true);
            setSubmitError(null);
            try {
                if (mode === "dm" && conversationId) {
                    await zero.mutate(
                        mutators.directMessages.send({
                            id: nanoid(),
                            conversationId,
                            content
                        })
                    );
                } else if (channelId) {
                    await zero.mutate(
                        mutators.messages.send({
                            id: nanoid(),
                            channelId,
                            content
                        })
                    );
                }
            } catch (err) {
                setSubmitError(err instanceof Error ? err.message : "Failed to send message");
            } finally {
                setIsSubmitting(false);
            }
        },
        [zero, mode, isSubmitting, channelId, conversationId]
    );

    // Use a ref for handleSubmit so the editor's handleKeyDown closure always
    // calls the latest version without forcing the editor to be recreated.
    const handleSubmitRef = useRef(handleSubmit);
    handleSubmitRef.current = handleSubmit;

    // Refs to always access the latest editor/functions from inside closures
    // that are captured once (e.g. ProseMirror handleKeyDown).
    const editorRef = useRef<ReturnType<typeof useEditor>>(null);
    const resetEditorRef = useRef<() => void>(() => {});

    const editor = useEditor({
        // SSR: do not create the editor during server-side rendering —
        // it will be created on the first client-side render instead.
        immediatelyRender: false,
        extensions: [
            StarterKit.configure({
                codeBlock: false, // replaced by CodeBlockLowlight
                link: false, // configured separately below
                underline: false, // configured separately below
                hardBreak: {
                    keepMarks: false
                }
            }),
            Underline,
            CodeBlockLowlight.configure({ lowlight }),
            Mention.configure({
                HTMLAttributes: {
                    class: "mention"
                },
                suggestion: {
                    items: ({ query }) => {
                        return mentionCandidatesRef.current.filter((u) =>
                            u.name.toLowerCase().startsWith(query.toLowerCase())
                        );
                    },
                    render: () => {
                        let component: ReactRenderer<MentionListRef, MentionListProps> | null =
                            null;
                        let popup: HTMLDivElement | null = null;

                        return {
                            onStart: (innerProps: SuggestionProps<MentionUser>) => {
                                component = new ReactRenderer(
                                    MentionList as React.ComponentType<MentionListProps>,
                                    {
                                        props: innerProps,
                                        editor: innerProps.editor
                                    }
                                );

                                popup = document.createElement("div");
                                popup.style.position = "absolute";
                                popup.style.zIndex = "50";
                                document.body.appendChild(popup);
                                popup.appendChild(component.element);

                                const rect = innerProps.clientRect?.();
                                if (rect) {
                                    popup.style.top = `${rect.bottom + window.scrollY + 4}px`;
                                    popup.style.left = `${rect.left + window.scrollX}px`;
                                }
                            },
                            onUpdate: (innerProps: SuggestionProps<MentionUser>) => {
                                component?.updateProps(innerProps);
                                const rect = innerProps.clientRect?.();
                                if (rect && popup) {
                                    popup.style.top = `${rect.bottom + window.scrollY + 4}px`;
                                    popup.style.left = `${rect.left + window.scrollX}px`;
                                }
                            },
                            onKeyDown: (innerProps: SuggestionKeyDownProps) => {
                                return component?.ref?.onKeyDown(innerProps) ?? false;
                            },
                            onExit: () => {
                                popup?.remove();
                                popup = null;
                                component?.destroy();
                                component = null;
                            }
                        };
                    }
                }
            }),
            Placeholder.configure({ placeholder: resolvedPlaceholder }),
            Link.configure({ openOnClick: false, autolink: true })
        ],
        editorProps: {
            attributes: {
                class: "prose prose-sm dark:prose-invert max-w-none focus:outline-none min-h-[36px] px-3 py-2 text-sm"
            },
            handleKeyDown: (_view, event) => {
                // Enter sends, Shift+Enter inserts a newline (hard break)
                if (event.key === "Enter" && !event.shiftKey) {
                    event.preventDefault();
                    const ed = editorRef.current;
                    if (!ed) return true;
                    const content = ed.getJSON();
                    const text = ed.state.doc.textContent.trim();
                    if (!text) return true;
                    void handleSubmitRef.current(content).then(() => {
                        resetEditorRef.current();
                    });
                    return true;
                }
                return false;
            }
        },
        editable: !disabled
    });

    editorRef.current = editor;

    if (!editor) return null;

    /**
     * Fully reset the editor after sending a message.
     * `clearContent` alone leaves ProseMirror's storedMarks intact, so the
     * next keystroke would reapply the previous formatting. We explicitly
     * dispatch a transaction that removes storedMarks after clearing.
     */
    const resetEditor = () => {
        editor.chain().clearContent(true).focus().run();
        // Remove any lingering stored marks so toolbar indicators clear
        const { tr } = editor.state;
        tr.setStoredMarks([]);
        editor.view.dispatch(tr);
    };
    resetEditorRef.current = resetEditor;

    const insertEmoji = (emoji: string) => {
        editor.chain().focus().insertContent(emoji).run();
        setShowEmoji(false);
    };

    return (
        <div
            className={cn(
                "border rounded-lg bg-background",
                disabled && "opacity-60 pointer-events-none"
            )}
        >
            {/* Toolbar */}
            <div className="flex items-center gap-0.5 px-2 pt-1.5 border-b">
                <ToolbarButton
                    onClick={() => editor.chain().focus().toggleBold().run()}
                    active={editor.isActive("bold")}
                    title="Bold"
                >
                    <Bold className="h-3.5 w-3.5" />
                </ToolbarButton>
                <ToolbarButton
                    onClick={() => editor.chain().focus().toggleItalic().run()}
                    active={editor.isActive("italic")}
                    title="Italic"
                >
                    <Italic className="h-3.5 w-3.5" />
                </ToolbarButton>
                <ToolbarButton
                    onClick={() => editor.chain().focus().toggleUnderline().run()}
                    active={editor.isActive("underline")}
                    title="Underline"
                >
                    <UnderlineIcon className="h-3.5 w-3.5" />
                </ToolbarButton>
                <ToolbarButton
                    onClick={() => editor.chain().focus().toggleStrike().run()}
                    active={editor.isActive("strike")}
                    title="Strikethrough"
                >
                    <Strikethrough className="h-3.5 w-3.5" />
                </ToolbarButton>

                <div className="w-px h-4 bg-border mx-0.5" />

                <ToolbarButton
                    onClick={() => editor.chain().focus().toggleCodeBlock().run()}
                    active={editor.isActive("codeBlock")}
                    title="Code block"
                >
                    <Code className="h-3.5 w-3.5" />
                </ToolbarButton>
                <ToolbarButton
                    onClick={() => editor.chain().focus().toggleBulletList().run()}
                    active={editor.isActive("bulletList")}
                    title="Bullet list"
                >
                    <List className="h-3.5 w-3.5" />
                </ToolbarButton>
                <ToolbarButton
                    onClick={() => editor.chain().focus().toggleOrderedList().run()}
                    active={editor.isActive("orderedList")}
                    title="Ordered list"
                >
                    <ListOrdered className="h-3.5 w-3.5" />
                </ToolbarButton>
                <ToolbarButton
                    onClick={() => editor.chain().focus().toggleBlockquote().run()}
                    active={editor.isActive("blockquote")}
                    title="Blockquote"
                >
                    <Quote className="h-3.5 w-3.5" />
                </ToolbarButton>

                <div className="flex-1" />

                {/* Emoji button */}
                <div className="relative">
                    <ToolbarButton
                        onClick={() => setShowEmoji((v) => !v)}
                        active={showEmoji}
                        title="Emoji"
                    >
                        <Smile className="h-3.5 w-3.5" />
                    </ToolbarButton>
                    {showEmoji && (
                        <div className="absolute bottom-full right-0 mb-1 bg-popover border rounded-md shadow-md p-2 grid grid-cols-8 gap-1 z-50 w-max">
                            {COMMON_EMOJIS.map((emoji) => (
                                <button
                                    key={emoji}
                                    type="button"
                                    className="flex items-center justify-center size-8 text-lg hover:bg-accent rounded transition-colors"
                                    onClick={() => insertEmoji(emoji)}
                                >
                                    {emoji}
                                </button>
                            ))}
                        </div>
                    )}
                </div>
            </div>

            {/* Editor area */}
            <EditorContent editor={editor} />

            {/* Inline send error — shown when the mutation is rejected server-side */}
            {submitError && <p className="px-3 pb-1 text-xs text-destructive">{submitError}</p>}

            {/* Footer hint + send button */}
            <div className="flex items-center justify-between px-2 pb-1.5 pt-0.5">
                <p className="text-xs text-muted-foreground">
                    <kbd className="font-mono">Shift+Enter</kbd> for new line
                </p>
                <Button
                    type="button"
                    size="sm"
                    disabled={disabled || isSubmitting}
                    onClick={() => {
                        const content = editor.getJSON();
                        const text = editor.state.doc.textContent.trim();
                        if (!text) return;
                        void handleSubmit(content).then(() => {
                            resetEditor();
                        });
                    }}
                >
                    <Send className="h-3.5 w-3.5 mr-1" />
                    Send
                </Button>
            </div>
        </div>
    );
}
