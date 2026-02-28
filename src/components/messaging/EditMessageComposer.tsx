import { useCallback, useRef, useState } from "react";
import { useEditor, EditorContent } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import Underline from "@tiptap/extension-underline";
import CodeBlockLowlight from "@tiptap/extension-code-block-lowlight";
import Link from "@tiptap/extension-link";
import type { JSONContent } from "@tiptap/react";
import { lowlight } from "@/lib/lowlight";
import { useZero } from "@/hooks/useZero";
import { mutators } from "@/zero/mutators";

// ---------------------------------------------------------------------------
// Props
// ---------------------------------------------------------------------------

interface EditMessageComposerProps {
    messageId: string;
    initialContent: JSONContent;
    onCancel: () => void;
    onSaved: () => void;
    /** Controls which mutator is called. Defaults to "channel". */
    messageType?: "channel" | "dm";
}

// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------

export function EditMessageComposer({
    messageId,
    initialContent,
    onCancel,
    onSaved,
    messageType = "channel"
}: EditMessageComposerProps) {
    const zero = useZero();
    const [saveError, setSaveError] = useState<string | null>(null);

    const handleSave = useCallback(
        async (content: JSONContent) => {
            setSaveError(null);
            try {
                if (messageType === "dm") {
                    await zero.mutate(mutators.directMessages.edit({ id: messageId, content }));
                } else {
                    await zero.mutate(mutators.messages.edit({ id: messageId, content }));
                }
                onSaved();
            } catch (err) {
                setSaveError(err instanceof Error ? err.message : "Failed to save edit");
            }
        },
        [zero, messageId, onSaved, messageType]
    );

    const handleSaveRef = useRef(handleSave);
    handleSaveRef.current = handleSave;

    const onCancelRef = useRef(onCancel);
    onCancelRef.current = onCancel;

    const editor = useEditor({
        immediatelyRender: false,
        extensions: [
            StarterKit.configure({ codeBlock: false, link: false, underline: false }),
            Underline,
            CodeBlockLowlight.configure({ lowlight }),
            Link.configure({ openOnClick: false, autolink: true })
        ],
        content: initialContent,
        editorProps: {
            attributes: {
                class: "prose prose-sm dark:prose-invert max-w-none focus:outline-none min-h-[36px] px-3 py-2 text-sm border rounded-md bg-background"
            },
            handleKeyDown: (view, event) => {
                if (event.key === "Escape") {
                    event.preventDefault();
                    onCancelRef.current();
                    return true;
                }
                if (event.key === "Enter" && !event.shiftKey) {
                    event.preventDefault();
                    const content = view.state.doc.toJSON();
                    const text = view.state.doc.textContent.trim();
                    if (!text) return true;
                    void handleSaveRef.current(content);
                    return true;
                }
                return false;
            }
        },
        autofocus: "end"
    });

    return (
        <div className="flex flex-col gap-1">
            <EditorContent editor={editor} />
            {saveError && <p className="text-destructive text-xs">{saveError}</p>}
            <p className="text-xs text-muted-foreground">
                <kbd className="font-mono">Enter</kbd> to save &middot;{" "}
                <kbd className="font-mono">Esc</kbd> to cancel
            </p>
        </div>
    );
}
