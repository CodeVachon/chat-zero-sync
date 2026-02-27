import { useState } from "react";
import { createServerFn } from "@tanstack/react-start";
import { getRequest } from "@tanstack/react-start/server";
import { useRouter } from "@tanstack/react-router";
import { eq } from "drizzle-orm";
import { nanoid } from "nanoid";
import { z } from "zod";
import { toast } from "sonner";
import { Copy, Link, Mail, Trash2, ChevronDown, ChevronUp } from "lucide-react";
import { auth } from "@/lib/auth";
import { db } from "@/db";
import { invitations, user as userTable } from "@/db/schema";
import { sendInviteEmail } from "@/lib/email";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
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

export interface InvitationRow {
    id: string;
    email: string | null;
    invitedByName: string;
    token: string;
    expiresAt: Date;
    acceptedAt: Date | null;
    createdAt: Date;
}

// ---------------------------------------------------------------------------
// Server functions
// ---------------------------------------------------------------------------

export const listInvitations = createServerFn().handler(async (): Promise<InvitationRow[]> => {
    const request = getRequest();
    const session = await auth.api.getSession({ headers: request.headers });
    if (!session || session.user.role !== "admin") {
        throw new Error("Unauthorized");
    }

    const rows = await db
        .select({
            id: invitations.id,
            email: invitations.email,
            invitedByName: userTable.name,
            token: invitations.token,
            expiresAt: invitations.expiresAt,
            acceptedAt: invitations.acceptedAt,
            createdAt: invitations.createdAt
        })
        .from(invitations)
        .leftJoin(userTable, eq(invitations.invitedBy, userTable.id))
        .orderBy(invitations.createdAt);

    return rows.map((r) => ({
        ...r,
        invitedByName: r.invitedByName ?? "Unknown"
    }));
});

// email is passed as empty string "" for link-only invites
export const createInvitation = createServerFn()
    .inputValidator(
        // Accept empty string (link-only) or a valid email address
        z.string().refine((v) => v === "" || z.string().email().safeParse(v).success, {
            message: "Must be a valid email address or empty"
        })
    )
    .handler(async ({ data: emailInput }): Promise<{ token: string; inviteUrl: string }> => {
        const request = getRequest();
        const session = await auth.api.getSession({ headers: request.headers });
        if (!session || session.user.role !== "admin") {
            throw new Error("Unauthorized");
        }

        const token = nanoid(32);
        const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
        const email = emailInput.trim() || null;

        await db.insert(invitations).values({
            email,
            invitedBy: session.user.id,
            token,
            expiresAt
        });

        const baseUrl = process.env.BETTER_AUTH_URL ?? "http://localhost:3000";
        const inviteUrl = `${baseUrl}/invite/${token}`;

        if (email) {
            await sendInviteEmail({ to: email, inviteUrl, invitedByName: session.user.name });
        }

        return { token, inviteUrl };
    });

export const revokeInvitation = createServerFn()
    .inputValidator((id: string) => id)
    .handler(async ({ data: id }) => {
        const request = getRequest();
        const session = await auth.api.getSession({ headers: request.headers });
        if (!session || session.user.role !== "admin") {
            throw new Error("Unauthorized");
        }
        await db.delete(invitations).where(eq(invitations.id, id));
    });

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function formatDateTime(date: Date): string {
    return new Intl.DateTimeFormat("en-US", {
        year: "numeric",
        month: "short",
        day: "numeric",
        hour: "2-digit",
        minute: "2-digit"
    }).format(new Date(date));
}

function isPending(inv: InvitationRow): boolean {
    return !inv.acceptedAt && new Date(inv.expiresAt) > new Date();
}

// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------

interface InvitationPanelProps {
    invitations: InvitationRow[];
}

export function InvitationPanel({ invitations: initialInvitations }: InvitationPanelProps) {
    const router = useRouter();
    const [email, setEmail] = useState("");
    const [isCreating, setIsCreating] = useState(false);
    const [generatedUrl, setGeneratedUrl] = useState<string | null>(null);
    const [revokeTarget, setRevokeTarget] = useState<InvitationRow | null>(null);
    const [isRevoking, setIsRevoking] = useState(false);
    const [showHistory, setShowHistory] = useState(false);

    const pending = initialInvitations.filter(isPending);
    const history = initialInvitations.filter((i) => !isPending(i));

    async function handleCreate() {
        if (email && !z.string().email().safeParse(email).success) {
            toast.error("Enter a valid email address or leave it blank.");
            return;
        }
        setIsCreating(true);
        setGeneratedUrl(null);
        try {
            const result = await createInvitation({ data: email || "" });
            setGeneratedUrl(result.inviteUrl);
            if (email) {
                toast.success(`Invite sent to ${email}`);
            } else {
                toast.success("Invite link generated");
            }
            setEmail("");
            await router.invalidate();
        } catch (err) {
            toast.error(err instanceof Error ? err.message : "Failed to create invite");
        } finally {
            setIsCreating(false);
        }
    }

    async function handleCopy(url: string) {
        await navigator.clipboard.writeText(url);
        toast.success("Invite link copied to clipboard");
    }

    async function handleRevoke() {
        if (!revokeTarget) return;
        setIsRevoking(true);
        try {
            await revokeInvitation({ data: revokeTarget.id });
            toast.success("Invitation revoked");
            setRevokeTarget(null);
            await router.invalidate();
        } catch (err) {
            toast.error(err instanceof Error ? err.message : "Failed to revoke");
        } finally {
            setIsRevoking(false);
        }
    }

    return (
        <div className="flex flex-col gap-6">
            {/* Create invite section */}
            <div className="rounded-lg border p-5 flex flex-col gap-4">
                <div className="flex flex-col gap-1">
                    <h3 className="font-semibold text-sm">Generate an Invite Link</h3>
                    <p className="text-muted-foreground text-xs">
                        Create a one-time link valid for 7 days. Optionally send it to a specific
                        email address.
                    </p>
                </div>
                <div className="flex flex-col gap-2 sm:flex-row sm:items-end">
                    <div className="flex flex-col gap-1.5 flex-1">
                        <Label htmlFor="invite-email" className="text-xs">
                            Email address (optional)
                        </Label>
                        <Input
                            id="invite-email"
                            type="email"
                            placeholder="user@example.com"
                            value={email}
                            onChange={(e) => setEmail(e.target.value)}
                        />
                    </div>
                    <Button onClick={() => void handleCreate()} disabled={isCreating}>
                        {email ? (
                            <>
                                <Mail className="size-4" />
                                {isCreating ? "Sending…" : "Send Invite"}
                            </>
                        ) : (
                            <>
                                <Link className="size-4" />
                                {isCreating ? "Generating…" : "Generate Link"}
                            </>
                        )}
                    </Button>
                </div>

                {generatedUrl && (
                    <div className="flex items-center gap-2 rounded-md border bg-muted/40 px-3 py-2">
                        <span className="flex-1 font-mono text-xs break-all text-muted-foreground">
                            {generatedUrl}
                        </span>
                        <Button
                            variant="outline"
                            size="sm"
                            className="shrink-0"
                            onClick={() => void handleCopy(generatedUrl)}
                        >
                            <Copy className="size-3.5" />
                            Copy
                        </Button>
                    </div>
                )}
            </div>

            {/* Pending invitations table */}
            <div className="flex flex-col gap-2">
                <h3 className="font-semibold text-sm">Active Invitations ({pending.length})</h3>
                <div className="rounded-lg border overflow-hidden">
                    <table className="w-full text-sm">
                        <thead className="bg-muted/50">
                            <tr>
                                <th className="text-left px-4 py-3 font-medium text-muted-foreground">
                                    Recipient
                                </th>
                                <th className="text-left px-4 py-3 font-medium text-muted-foreground">
                                    Created By
                                </th>
                                <th className="text-left px-4 py-3 font-medium text-muted-foreground">
                                    Expires
                                </th>
                                <th className="px-4 py-3" />
                            </tr>
                        </thead>
                        <tbody>
                            {pending.length === 0 && (
                                <tr>
                                    <td
                                        colSpan={4}
                                        className="px-4 py-8 text-center text-muted-foreground"
                                    >
                                        No active invitations.
                                    </td>
                                </tr>
                            )}
                            {pending.map((inv, idx) => (
                                <tr
                                    key={inv.id}
                                    className={idx % 2 === 0 ? "bg-background" : "bg-muted/20"}
                                >
                                    <td className="px-4 py-3">
                                        {inv.email ? (
                                            <span>{inv.email}</span>
                                        ) : (
                                            <span className="text-muted-foreground italic">
                                                Link invite
                                            </span>
                                        )}
                                    </td>
                                    <td className="px-4 py-3 text-muted-foreground">
                                        {inv.invitedByName}
                                    </td>
                                    <td className="px-4 py-3 text-muted-foreground text-xs">
                                        {formatDateTime(inv.expiresAt)}
                                    </td>
                                    <td className="px-4 py-3 text-right">
                                        <div className="flex items-center justify-end gap-1">
                                            <Button
                                                variant="ghost"
                                                size="sm"
                                                className="h-7 px-2 text-xs"
                                                onClick={() => {
                                                    // Use VITE_BETTER_AUTH_URL so this matches
                                                    // the URL the server embeds in invite emails.
                                                    const baseUrl =
                                                        import.meta.env.VITE_BETTER_AUTH_URL ??
                                                        window.location.origin;
                                                    void handleCopy(
                                                        `${baseUrl}/invite/${inv.token}`
                                                    );
                                                }}
                                            >
                                                <Copy className="size-3.5" />
                                                Copy
                                            </Button>
                                            <Button
                                                variant="ghost"
                                                size="sm"
                                                className="h-7 px-2 text-xs text-destructive hover:text-destructive"
                                                onClick={() => setRevokeTarget(inv)}
                                            >
                                                <Trash2 className="size-3.5" />
                                                Revoke
                                            </Button>
                                        </div>
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            </div>

            {/* History section */}
            {history.length > 0 && (
                <div className="flex flex-col gap-2">
                    <button
                        onClick={() => setShowHistory((v) => !v)}
                        className="flex items-center gap-1.5 text-sm font-semibold text-muted-foreground hover:text-foreground transition-colors self-start"
                    >
                        {showHistory ? (
                            <ChevronUp className="size-4" />
                        ) : (
                            <ChevronDown className="size-4" />
                        )}
                        Invitation History ({history.length})
                    </button>

                    {showHistory && (
                        <div className="rounded-lg border overflow-hidden">
                            <table className="w-full text-sm">
                                <thead className="bg-muted/50">
                                    <tr>
                                        <th className="text-left px-4 py-3 font-medium text-muted-foreground">
                                            Recipient
                                        </th>
                                        <th className="text-left px-4 py-3 font-medium text-muted-foreground">
                                            Created By
                                        </th>
                                        <th className="text-left px-4 py-3 font-medium text-muted-foreground">
                                            Status
                                        </th>
                                        <th className="text-left px-4 py-3 font-medium text-muted-foreground">
                                            Date
                                        </th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {history.map((inv, idx) => (
                                        <tr
                                            key={inv.id}
                                            className={
                                                idx % 2 === 0 ? "bg-background" : "bg-muted/20"
                                            }
                                        >
                                            <td className="px-4 py-3">
                                                {inv.email ?? (
                                                    <span className="text-muted-foreground italic">
                                                        Link invite
                                                    </span>
                                                )}
                                            </td>
                                            <td className="px-4 py-3 text-muted-foreground">
                                                {inv.invitedByName}
                                            </td>
                                            <td className="px-4 py-3">
                                                {inv.acceptedAt ? (
                                                    <Badge
                                                        variant="outline"
                                                        className="border-green-500 text-green-600 dark:text-green-400"
                                                    >
                                                        Accepted
                                                    </Badge>
                                                ) : (
                                                    <Badge variant="secondary">Expired</Badge>
                                                )}
                                            </td>
                                            <td className="px-4 py-3 text-muted-foreground text-xs">
                                                {formatDateTime(inv.acceptedAt ?? inv.expiresAt)}
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    )}
                </div>
            )}

            {/* Revoke confirmation */}
            <AlertDialog
                open={!!revokeTarget}
                onOpenChange={(open) => !open && setRevokeTarget(null)}
            >
                <AlertDialogContent>
                    <AlertDialogHeader>
                        <AlertDialogTitle>Revoke this invitation?</AlertDialogTitle>
                        <AlertDialogDescription>
                            {revokeTarget?.email
                                ? `The invitation for ${revokeTarget.email} will be permanently deleted. They will not be able to use the link.`
                                : "This invite link will be permanently deleted and can no longer be used."}
                        </AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                        <AlertDialogCancel disabled={isRevoking}>Cancel</AlertDialogCancel>
                        <AlertDialogAction
                            variant="destructive"
                            onClick={() => void handleRevoke()}
                            disabled={isRevoking}
                        >
                            {isRevoking ? "Revoking…" : "Revoke Invitation"}
                        </AlertDialogAction>
                    </AlertDialogFooter>
                </AlertDialogContent>
            </AlertDialog>
        </div>
    );
}
