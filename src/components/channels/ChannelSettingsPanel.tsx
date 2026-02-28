import { useState, useEffect, useId } from "react";
import { useRouter } from "@tanstack/react-router";
import { useZero } from "@/hooks/useZero";
import { mutators } from "@/zero/mutators";
import {
    Sheet,
    SheetContent,
    SheetHeader,
    SheetTitle,
    SheetDescription,
    SheetFooter
} from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { Separator } from "@/components/ui/separator";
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

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

interface ChannelSettingsPanelProps {
    channel: {
        id: string;
        name: string;
        slug: string;
        description: string | null | undefined;
        isPrivate: boolean;
        isArchived: boolean;
    };
    open: boolean;
    onOpenChange: (open: boolean) => void;
    isAdmin: boolean;
}

type ActiveTab = "general" | "danger";

// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------

export function ChannelSettingsPanel({
    channel,
    open,
    onOpenChange,
    isAdmin
}: ChannelSettingsPanelProps) {
    const router = useRouter();
    const zero = useZero();
    const nameId = useId();
    const descId = useId();
    const privateId = useId();
    const deleteConfirmId = useId();

    const [tab, setTab] = useState<ActiveTab>("general");

    // General form state
    const [name, setName] = useState(channel.name);
    const [description, setDescription] = useState(channel.description ?? "");
    const [isPrivate, setIsPrivate] = useState(channel.isPrivate);
    const [isSaving, setIsSaving] = useState(false);
    const [saveError, setSaveError] = useState<string | null>(null);
    const [saveSuccess, setSaveSuccess] = useState(false);

    // Confirmation dialogs
    const [privacyWarningOpen, setPrivacyWarningOpen] = useState(false);
    const [archiveConfirmOpen, setArchiveConfirmOpen] = useState(false);
    const [deleteConfirmOpen, setDeleteConfirmOpen] = useState(false);
    const [deleteConfirmName, setDeleteConfirmName] = useState("");
    const [dangerLoading, setDangerLoading] = useState(false);
    const [dangerError, setDangerError] = useState<string | null>(null);

    // Reset form state whenever the channel changes (e.g. navigating between channels)
    useEffect(() => {
        setName(channel.name);
        setDescription(channel.description ?? "");
        setIsPrivate(channel.isPrivate);
        setSaveError(null);
        setSaveSuccess(false);
        setTab("general");
    }, [channel.id, channel.name, channel.description, channel.isPrivate]);

    const isDirty =
        name.trim() !== channel.name ||
        description.trim() !== (channel.description ?? "") ||
        isPrivate !== channel.isPrivate;

    // Reset form when panel opens with fresh channel data
    const handleOpenChange = (nextOpen: boolean) => {
        if (nextOpen) {
            setName(channel.name);
            setDescription(channel.description ?? "");
            setIsPrivate(channel.isPrivate);
            setSaveError(null);
            setSaveSuccess(false);
            setTab("general");
        }
        onOpenChange(nextOpen);
    };

    const handlePrivacyToggle = (checked: boolean) => {
        if (channel.isPrivate && !checked) {
            // Making public — show warning
            setPrivacyWarningOpen(true);
        } else {
            setIsPrivate(checked);
        }
    };

    const handleSave = async () => {
        setIsSaving(true);
        setSaveError(null);
        setSaveSuccess(false);

        try {
            await zero.mutate(
                mutators.channels.update({
                    id: channel.id,
                    name: name.trim(),
                    description: description.trim() || undefined,
                    isPrivate
                })
            );
            setSaveSuccess(true);
            setTimeout(() => setSaveSuccess(false), 3000);
        } catch (err) {
            setSaveError(err instanceof Error ? err.message : "Failed to save changes");
        } finally {
            setIsSaving(false);
        }
    };

    const handleArchive = async () => {
        setDangerLoading(true);
        setDangerError(null);
        try {
            await zero.mutate(mutators.channels.archive({ id: channel.id }));
            onOpenChange(false);
            await router.navigate({ to: "/" });
        } catch (err) {
            setDangerError(err instanceof Error ? err.message : "Failed to archive channel");
        } finally {
            setDangerLoading(false);
            setArchiveConfirmOpen(false);
        }
    };

    const handleDelete = async () => {
        setDangerLoading(true);
        setDangerError(null);
        try {
            await zero.mutate(mutators.channels.delete({ id: channel.id }));
            onOpenChange(false);
            await router.navigate({ to: "/" });
        } catch (err) {
            setDangerError(err instanceof Error ? err.message : "Failed to delete channel");
        } finally {
            setDangerLoading(false);
            setDeleteConfirmOpen(false);
        }
    };

    return (
        <>
            <Sheet open={open} onOpenChange={handleOpenChange}>
                <SheetContent side="right" className="flex flex-col gap-0 p-0 sm:max-w-sm">
                    <SheetHeader className="px-4 pt-4 pb-3 border-b">
                        <SheetTitle>Channel Settings</SheetTitle>
                        <SheetDescription>#{channel.name}</SheetDescription>
                    </SheetHeader>

                    {/* Tabs */}
                    <div className="flex gap-0 border-b">
                        {(["general", "danger"] as ActiveTab[]).map((t) => (
                            <button
                                key={t}
                                onClick={() => setTab(t)}
                                className={[
                                    "flex-1 px-4 py-2 text-sm font-medium transition-colors border-b-2 capitalize",
                                    tab === t
                                        ? "border-primary text-foreground"
                                        : "border-transparent text-muted-foreground hover:text-foreground"
                                ].join(" ")}
                            >
                                {t === "danger" ? "Danger Zone" : "General"}
                            </button>
                        ))}
                    </div>

                    {/* Tab: General */}
                    {tab === "general" && (
                        <div className="flex flex-1 flex-col gap-4 overflow-y-auto px-4 py-4">
                            <div className="flex flex-col gap-1.5">
                                <Label htmlFor={nameId}>Channel name</Label>
                                <Input
                                    id={nameId}
                                    value={name}
                                    onChange={(e) => {
                                        setName(e.target.value);
                                        setSaveError(null);
                                    }}
                                    maxLength={80}
                                />
                                {/* Channel slugs are immutable after creation — the URL
                                    does not change when the display name is updated.
                                    The slug preview below is informational only. */}
                                <p className="text-muted-foreground text-xs">
                                    URL slug: <span className="font-mono">#{channel.slug}</span>{" "}
                                    <span className="italic">(cannot be changed)</span>
                                </p>
                            </div>

                            <div className="flex flex-col gap-1.5">
                                <Label htmlFor={descId}>Description</Label>
                                <Textarea
                                    id={descId}
                                    value={description}
                                    onChange={(e) => setDescription(e.target.value)}
                                    rows={3}
                                    maxLength={500}
                                    placeholder="What's this channel about?"
                                />
                            </div>

                            <div className="flex items-center justify-between gap-4 rounded-lg border p-3">
                                <div className="flex flex-col gap-0.5">
                                    <Label htmlFor={privateId} className="cursor-pointer">
                                        Private channel
                                    </Label>
                                    <p className="text-muted-foreground text-xs">
                                        Only invited members can view
                                    </p>
                                </div>
                                <Switch
                                    id={privateId}
                                    checked={isPrivate}
                                    onCheckedChange={handlePrivacyToggle}
                                />
                            </div>

                            {saveError && <p className="text-destructive text-sm">{saveError}</p>}
                            {saveSuccess && (
                                <p className="text-sm text-green-600 dark:text-green-400">
                                    Changes saved!
                                </p>
                            )}

                            <SheetFooter>
                                <Button
                                    onClick={() => void handleSave()}
                                    disabled={!isDirty || isSaving || name.trim().length < 2}
                                >
                                    {isSaving ? "Saving…" : "Save changes"}
                                </Button>
                            </SheetFooter>
                        </div>
                    )}

                    {/* Tab: Danger Zone */}
                    {tab === "danger" && (
                        <div className="flex flex-1 flex-col gap-4 overflow-y-auto px-4 py-4">
                            {dangerError && (
                                <p className="text-destructive text-sm">{dangerError}</p>
                            )}

                            {/* Archive */}
                            {!channel.isArchived && (
                                <div className="rounded-lg border border-orange-200 dark:border-orange-900 p-4 flex flex-col gap-2">
                                    <p className="text-sm font-medium">Archive this channel</p>
                                    <p className="text-muted-foreground text-xs">
                                        Archiving hides this channel from the sidebar and prevents
                                        new messages. It can be unarchived later.
                                    </p>
                                    <Button
                                        variant="outline"
                                        size="sm"
                                        className="self-start border-orange-400 text-orange-600 hover:bg-orange-50 dark:hover:bg-orange-950"
                                        onClick={() => setArchiveConfirmOpen(true)}
                                        disabled={dangerLoading}
                                    >
                                        Archive channel
                                    </Button>
                                </div>
                            )}

                            {/* Delete — admin only */}
                            {isAdmin && (
                                <>
                                    <Separator />
                                    <div className="rounded-lg border border-destructive/30 p-4 flex flex-col gap-2">
                                        <p className="text-sm font-medium text-destructive">
                                            Delete this channel
                                        </p>
                                        <p className="text-muted-foreground text-xs">
                                            Permanently deletes the channel and all its messages.
                                            This cannot be undone.
                                        </p>
                                        <Button
                                            variant="destructive"
                                            size="sm"
                                            className="self-start"
                                            onClick={() => {
                                                setDeleteConfirmName("");
                                                setDeleteConfirmOpen(true);
                                            }}
                                            disabled={dangerLoading}
                                        >
                                            Delete channel
                                        </Button>
                                    </div>
                                </>
                            )}
                        </div>
                    )}
                </SheetContent>
            </Sheet>

            {/* Privacy warning dialog */}
            <AlertDialog open={privacyWarningOpen} onOpenChange={setPrivacyWarningOpen}>
                <AlertDialogContent>
                    <AlertDialogHeader>
                        <AlertDialogTitle>Make channel public?</AlertDialogTitle>
                        <AlertDialogDescription>
                            All workspace members will be able to see and join this channel.
                            Existing members will remain. This cannot be undone without admin help.
                        </AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                        <AlertDialogCancel onClick={() => setPrivacyWarningOpen(false)}>
                            Keep private
                        </AlertDialogCancel>
                        <AlertDialogAction
                            onClick={() => {
                                setIsPrivate(false);
                                setPrivacyWarningOpen(false);
                            }}
                        >
                            Make public
                        </AlertDialogAction>
                    </AlertDialogFooter>
                </AlertDialogContent>
            </AlertDialog>

            {/* Archive confirmation */}
            <AlertDialog open={archiveConfirmOpen} onOpenChange={setArchiveConfirmOpen}>
                <AlertDialogContent>
                    <AlertDialogHeader>
                        <AlertDialogTitle>Archive #{channel.name}?</AlertDialogTitle>
                        <AlertDialogDescription>
                            This channel will be hidden from the sidebar and no new messages can be
                            sent. Existing messages are preserved.
                        </AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                        <AlertDialogCancel>Cancel</AlertDialogCancel>
                        <AlertDialogAction
                            variant="destructive"
                            onClick={() => void handleArchive()}
                        >
                            {dangerLoading ? "Archiving…" : "Archive channel"}
                        </AlertDialogAction>
                    </AlertDialogFooter>
                </AlertDialogContent>
            </AlertDialog>

            {/* Delete confirmation */}
            <AlertDialog open={deleteConfirmOpen} onOpenChange={setDeleteConfirmOpen}>
                <AlertDialogContent>
                    <AlertDialogHeader>
                        <AlertDialogTitle>Delete #{channel.name}?</AlertDialogTitle>
                        <AlertDialogDescription>
                            This will permanently delete the channel and all its messages. To
                            confirm, type the channel name below.
                        </AlertDialogDescription>
                    </AlertDialogHeader>
                    <div className="px-1 pb-2">
                        <Input
                            id={deleteConfirmId}
                            placeholder={channel.name}
                            value={deleteConfirmName}
                            onChange={(e) => setDeleteConfirmName(e.target.value)}
                        />
                    </div>
                    <AlertDialogFooter>
                        <AlertDialogCancel>Cancel</AlertDialogCancel>
                        <AlertDialogAction
                            variant="destructive"
                            onClick={() => void handleDelete()}
                            disabled={deleteConfirmName !== channel.name || dangerLoading}
                        >
                            {dangerLoading ? "Deleting…" : "Delete permanently"}
                        </AlertDialogAction>
                    </AlertDialogFooter>
                </AlertDialogContent>
            </AlertDialog>
        </>
    );
}
