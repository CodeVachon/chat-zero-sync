import { useState, useId } from "react";
import { useRouter } from "@tanstack/react-router";
import { useZero } from "@/hooks/useZero";
import { newUUID } from "@/lib/utils";
import { mutators } from "@/zero/mutators";
import { toSlug } from "@/lib/channel-utils";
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
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";

// ---------------------------------------------------------------------------
// Props
// ---------------------------------------------------------------------------

interface CreateChannelModalProps {
    open: boolean;
    onOpenChange: (open: boolean) => void;
}

// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------

export function CreateChannelModal({ open, onOpenChange }: CreateChannelModalProps) {
    const router = useRouter();
    const zero = useZero();
    const nameId = useId();
    const descId = useId();
    const privateId = useId();

    const [name, setName] = useState("");
    const [description, setDescription] = useState("");
    const [isPrivate, setIsPrivate] = useState(false);
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [error, setError] = useState<string | null>(null);

    const slug = toSlug(name);
    const isValid = name.trim().length >= 2;

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!isValid || isSubmitting) return;

        setIsSubmitting(true);
        setError(null);

        try {
            const channelId = newUUID();
            const memberId = newUUID();

            await zero.mutate(
                mutators.channels.create({
                    id: channelId,
                    memberId,
                    name: name.trim(),
                    slug,
                    description: description.trim() || undefined,
                    isPrivate
                })
            );

            onOpenChange(false);
            setName("");
            setDescription("");
            setIsPrivate(false);

            await router.navigate({ to: "/channels/$channelId", params: { channelId } });
        } catch (err) {
            setError(err instanceof Error ? err.message : "Failed to create channel");
        } finally {
            setIsSubmitting(false);
        }
    };

    const handleOpenChange = (nextOpen: boolean) => {
        if (!isSubmitting) {
            onOpenChange(nextOpen);
            if (!nextOpen) {
                setName("");
                setDescription("");
                setIsPrivate(false);
                setError(null);
            }
        }
    };

    return (
        <Dialog open={open} onOpenChange={handleOpenChange}>
            <DialogContent className="sm:max-w-md">
                <DialogHeader>
                    <DialogTitle>Create a channel</DialogTitle>
                    <DialogDescription>
                        Channels are where your team communicates. Best when organized around a
                        topic.
                    </DialogDescription>
                </DialogHeader>

                <form onSubmit={(e) => void handleSubmit(e)} className="flex flex-col gap-4">
                    {/* Name */}
                    <div className="flex flex-col gap-1.5">
                        <Label htmlFor={nameId}>Channel name</Label>
                        <Input
                            id={nameId}
                            placeholder="e.g. marketing"
                            value={name}
                            onChange={(e) => {
                                setName(e.target.value);
                                setError(null);
                            }}
                            maxLength={80}
                            required
                            autoFocus
                        />
                        {slug && (
                            <p className="text-muted-foreground text-xs">
                                URL: <span className="font-mono">#{slug}</span>
                            </p>
                        )}
                    </div>

                    {/* Description */}
                    <div className="flex flex-col gap-1.5">
                        <Label htmlFor={descId}>
                            Description{" "}
                            <span className="text-muted-foreground font-normal">(optional)</span>
                        </Label>
                        <Textarea
                            id={descId}
                            placeholder="What's this channel about?"
                            value={description}
                            onChange={(e) => setDescription(e.target.value)}
                            rows={2}
                            maxLength={500}
                        />
                    </div>

                    {/* Private toggle */}
                    <div className="flex items-center justify-between gap-4 rounded-lg border p-3">
                        <div className="flex flex-col gap-0.5">
                            <Label htmlFor={privateId} className="cursor-pointer">
                                Make private
                            </Label>
                            <p className="text-muted-foreground text-xs">
                                Only invited members can view this channel
                            </p>
                        </div>
                        <Switch id={privateId} checked={isPrivate} onCheckedChange={setIsPrivate} />
                    </div>

                    {error && <p className="text-destructive text-sm">{error}</p>}

                    <DialogFooter>
                        <Button
                            type="button"
                            variant="outline"
                            onClick={() => handleOpenChange(false)}
                            disabled={isSubmitting}
                        >
                            Cancel
                        </Button>
                        <Button type="submit" disabled={!isValid || isSubmitting}>
                            {isSubmitting ? "Creating…" : "Create channel"}
                        </Button>
                    </DialogFooter>
                </form>
            </DialogContent>
        </Dialog>
    );
}
