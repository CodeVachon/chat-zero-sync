import { useState } from "react";
import { createServerFn } from "@tanstack/react-start";
import { getRequest } from "@tanstack/react-start/server";
import { useRouter } from "@tanstack/react-router";
import { eq, count, ne } from "drizzle-orm";
import { z } from "zod";
import { toast } from "sonner";
import { MoreHorizontal, ShieldCheck, ShieldOff, UserX, UserCheck } from "lucide-react";
import { auth } from "@/lib/auth";
import { db } from "@/db";
import { user as userTable, session as sessionTable } from "@/db/schema";
import { getInitials } from "@/lib/avatar-utils";
import { formatAdminDate } from "@/lib/format-date";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
    DropdownMenu,
    DropdownMenuTrigger,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuSeparator
} from "@/components/ui/dropdown-menu";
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
import { Input } from "@/components/ui/input";

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

export interface AdminUser {
    id: string;
    name: string;
    email: string;
    role: string;
    isActive: boolean;
    createdAt: Date;
}

// ---------------------------------------------------------------------------
// Server functions
// ---------------------------------------------------------------------------

export const listUsers = createServerFn().handler(async (): Promise<AdminUser[]> => {
    const request = getRequest();
    const session = await auth.api.getSession({ headers: request.headers });
    if (!session || session.user.role !== "admin") {
        throw new Error("Unauthorized");
    }

    const rows = await db
        .select({
            id: userTable.id,
            name: userTable.name,
            email: userTable.email,
            role: userTable.role,
            isActive: userTable.isActive,
            createdAt: userTable.createdAt
        })
        .from(userTable)
        // Exclude the system sentinel user that owns #general — it is not a real
        // account and should not appear in the admin panel or be acted upon.
        .where(ne(userTable.email, "system@localhost"))
        .orderBy(userTable.createdAt);

    return rows;
});

export const promoteUser = createServerFn()
    .inputValidator(z.string().min(1, "userId is required"))
    .handler(async ({ data: userId }) => {
        const request = getRequest();
        const session = await auth.api.getSession({ headers: request.headers });
        if (!session || session.user.role !== "admin") {
            throw new Error("Unauthorized");
        }
        await db.update(userTable).set({ role: "admin" }).where(eq(userTable.id, userId));
    });

export const demoteUser = createServerFn()
    .inputValidator(z.string().min(1, "userId is required"))
    .handler(async ({ data: userId }) => {
        const request = getRequest();
        const session = await auth.api.getSession({ headers: request.headers });
        if (!session || session.user.role !== "admin") {
            throw new Error("Unauthorized");
        }

        // Cannot demote if this is the only admin
        const [{ adminCount }] = await db
            .select({ adminCount: count() })
            .from(userTable)
            .where(eq(userTable.role, "admin"));

        if (adminCount <= 1) {
            throw new Error("Cannot demote the sole remaining administrator.");
        }

        // Protect self-demotion
        if (session.user.id === userId) {
            throw new Error("You cannot demote yourself.");
        }

        await db.update(userTable).set({ role: "member" }).where(eq(userTable.id, userId));
    });

export const deactivateUser = createServerFn()
    .inputValidator(z.string().min(1, "userId is required"))
    .handler(async ({ data: userId }) => {
        const request = getRequest();
        const session = await auth.api.getSession({ headers: request.headers });
        if (!session || session.user.role !== "admin") {
            throw new Error("Unauthorized");
        }
        if (session.user.id === userId) {
            throw new Error("You cannot deactivate your own account.");
        }
        await db.update(userTable).set({ isActive: false }).where(eq(userTable.id, userId));
        // Delete all active sessions for the user directly via Drizzle.
        // Better-Auth's revokeSessions endpoint only revokes the *calling* user's
        // own sessions; there is no server-side admin API to revoke another user's
        // sessions without the admin plugin, so we delete from the session table.
        await db.delete(sessionTable).where(eq(sessionTable.userId, userId));
    });

export const reactivateUser = createServerFn()
    .inputValidator(z.string().min(1, "userId is required"))
    .handler(async ({ data: userId }) => {
        const request = getRequest();
        const session = await auth.api.getSession({ headers: request.headers });
        if (!session || session.user.role !== "admin") {
            throw new Error("Unauthorized");
        }
        await db.update(userTable).set({ isActive: true }).where(eq(userTable.id, userId));
    });

// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------

interface UserManagementPanelProps {
    users: AdminUser[];
    currentUserId: string;
}

type DialogType = "promote" | "demote" | "deactivate" | "reactivate" | null;

export function UserManagementPanel({
    users: initialUsers,
    currentUserId
}: UserManagementPanelProps) {
    const router = useRouter();
    const [search, setSearch] = useState("");
    const [dialogType, setDialogType] = useState<DialogType>(null);
    const [targetUser, setTargetUser] = useState<AdminUser | null>(null);
    const [isLoading, setIsLoading] = useState(false);

    const filtered = initialUsers.filter(
        (u) =>
            u.name.toLowerCase().includes(search.toLowerCase()) ||
            u.email.toLowerCase().includes(search.toLowerCase())
    );

    function openDialog(type: DialogType, u: AdminUser) {
        setTargetUser(u);
        setDialogType(type);
    }

    function closeDialog() {
        setDialogType(null);
        setTargetUser(null);
    }

    async function handleConfirm() {
        if (!targetUser || !dialogType) return;
        setIsLoading(true);
        try {
            if (dialogType === "promote") {
                await promoteUser({ data: targetUser.id });
                toast.success(`${targetUser.name} promoted to admin`);
            } else if (dialogType === "demote") {
                await demoteUser({ data: targetUser.id });
                toast.success(`${targetUser.name} demoted to member`);
            } else if (dialogType === "deactivate") {
                await deactivateUser({ data: targetUser.id });
                toast.success(`${targetUser.name} has been deactivated`);
            } else if (dialogType === "reactivate") {
                await reactivateUser({ data: targetUser.id });
                toast.success(`${targetUser.name} has been reactivated`);
            }
            closeDialog();
            await router.invalidate();
        } catch (err) {
            toast.error(err instanceof Error ? err.message : "Action failed");
        } finally {
            setIsLoading(false);
        }
    }

    const dialogConfig: Record<
        NonNullable<DialogType>,
        {
            title: string;
            description: string;
            actionLabel: string;
            variant: "default" | "destructive";
        }
    > = {
        promote: {
            title: `Promote ${targetUser?.name} to Admin?`,
            description:
                "This user will gain full admin privileges including managing users, channels, and invitations.",
            actionLabel: "Promote to Admin",
            variant: "default"
        },
        demote: {
            title: `Demote ${targetUser?.name} to Member?`,
            description: "This user will lose all admin privileges.",
            actionLabel: "Demote to Member",
            variant: "destructive"
        },
        deactivate: {
            title: `Deactivate ${targetUser?.name}?`,
            description:
                "This user will be immediately signed out and will not be able to log in. Their messages and content are preserved.",
            actionLabel: "Deactivate User",
            variant: "destructive"
        },
        reactivate: {
            title: `Reactivate ${targetUser?.name}?`,
            description: "This user will regain the ability to sign in.",
            actionLabel: "Reactivate User",
            variant: "default"
        }
    };

    return (
        <div className="flex flex-col gap-4">
            {/* Search */}
            <Input
                placeholder="Search users…"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="max-w-sm"
            />

            {/* Table */}
            <div className="rounded-lg border overflow-hidden">
                <table className="w-full text-sm">
                    <thead className="bg-muted/50">
                        <tr>
                            <th className="text-left px-4 py-3 font-medium text-muted-foreground">
                                User
                            </th>
                            <th className="text-left px-4 py-3 font-medium text-muted-foreground">
                                Role
                            </th>
                            <th className="text-left px-4 py-3 font-medium text-muted-foreground">
                                Status
                            </th>
                            <th className="text-left px-4 py-3 font-medium text-muted-foreground">
                                Joined
                            </th>
                            <th className="px-4 py-3" />
                        </tr>
                    </thead>
                    <tbody>
                        {filtered.length === 0 && (
                            <tr>
                                <td
                                    colSpan={5}
                                    className="px-4 py-8 text-center text-muted-foreground"
                                >
                                    No users found.
                                </td>
                            </tr>
                        )}
                        {filtered.map((u, idx) => (
                            <tr
                                key={u.id}
                                className={idx % 2 === 0 ? "bg-background" : "bg-muted/20"}
                            >
                                <td className="px-4 py-3">
                                    <div className="flex items-center gap-3">
                                        <Avatar size="sm">
                                            <AvatarFallback>{getInitials(u.name)}</AvatarFallback>
                                        </Avatar>
                                        <div className="flex flex-col">
                                            <span className="font-medium leading-tight">
                                                {u.name}
                                                {u.id === currentUserId && (
                                                    <span className="text-muted-foreground text-xs ml-1.5">
                                                        (you)
                                                    </span>
                                                )}
                                            </span>
                                            <span className="text-muted-foreground text-xs">
                                                {u.email}
                                            </span>
                                        </div>
                                    </div>
                                </td>
                                <td className="px-4 py-3">
                                    {u.role === "admin" ? (
                                        <Badge variant="default">Admin</Badge>
                                    ) : (
                                        <Badge variant="secondary">Member</Badge>
                                    )}
                                </td>
                                <td className="px-4 py-3">
                                    {u.isActive ? (
                                        <Badge
                                            variant="outline"
                                            className="border-green-500 text-green-600 dark:text-green-400"
                                        >
                                            Active
                                        </Badge>
                                    ) : (
                                        <Badge
                                            variant="outline"
                                            className="border-destructive text-destructive"
                                        >
                                            Deactivated
                                        </Badge>
                                    )}
                                </td>
                                <td className="px-4 py-3 text-muted-foreground text-xs">
                                    {formatAdminDate(u.createdAt)}
                                </td>
                                <td className="px-4 py-3 text-right">
                                    <DropdownMenu>
                                        <DropdownMenuTrigger
                                            render={
                                                <Button
                                                    variant="ghost"
                                                    size="sm"
                                                    className="h-7 w-7 p-0"
                                                    aria-label="Actions"
                                                >
                                                    <MoreHorizontal className="size-4" />
                                                </Button>
                                            }
                                        />
                                        <DropdownMenuContent align="end">
                                            {u.role === "member" && (
                                                <DropdownMenuItem
                                                    onClick={() => openDialog("promote", u)}
                                                >
                                                    <ShieldCheck className="size-4" />
                                                    Promote to Admin
                                                </DropdownMenuItem>
                                            )}
                                            {u.role === "admin" && u.id !== currentUserId && (
                                                <DropdownMenuItem
                                                    onClick={() => openDialog("demote", u)}
                                                    variant="destructive"
                                                >
                                                    <ShieldOff className="size-4" />
                                                    Demote to Member
                                                </DropdownMenuItem>
                                            )}
                                            {(u.role === "member" || u.role === "admin") &&
                                                u.isActive &&
                                                u.id !== currentUserId && (
                                                    <>
                                                        <DropdownMenuSeparator />
                                                        <DropdownMenuItem
                                                            onClick={() =>
                                                                openDialog("deactivate", u)
                                                            }
                                                            variant="destructive"
                                                        >
                                                            <UserX className="size-4" />
                                                            Deactivate
                                                        </DropdownMenuItem>
                                                    </>
                                                )}
                                            {!u.isActive && (
                                                <DropdownMenuItem
                                                    onClick={() => openDialog("reactivate", u)}
                                                >
                                                    <UserCheck className="size-4" />
                                                    Reactivate
                                                </DropdownMenuItem>
                                            )}
                                        </DropdownMenuContent>
                                    </DropdownMenu>
                                </td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            </div>

            {/* Confirm dialog */}
            {dialogType && targetUser && (
                <AlertDialog open onOpenChange={(open) => !open && closeDialog()}>
                    <AlertDialogContent>
                        <AlertDialogHeader>
                            <AlertDialogTitle>{dialogConfig[dialogType].title}</AlertDialogTitle>
                            <AlertDialogDescription>
                                {dialogConfig[dialogType].description}
                            </AlertDialogDescription>
                        </AlertDialogHeader>
                        <AlertDialogFooter>
                            <AlertDialogCancel onClick={closeDialog} disabled={isLoading}>
                                Cancel
                            </AlertDialogCancel>
                            <AlertDialogAction
                                variant={dialogConfig[dialogType].variant}
                                onClick={() => void handleConfirm()}
                                disabled={isLoading}
                            >
                                {isLoading ? "Please wait…" : dialogConfig[dialogType].actionLabel}
                            </AlertDialogAction>
                        </AlertDialogFooter>
                    </AlertDialogContent>
                </AlertDialog>
            )}
        </div>
    );
}
