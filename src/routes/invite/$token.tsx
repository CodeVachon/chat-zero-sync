import * as React from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useRouter } from "@tanstack/react-router";
import { createServerFn } from "@tanstack/react-start";
import { and, eq, gt, isNull } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { invitations } from "@/db/schema";
import { signUp } from "@/lib/auth-client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Field, FieldGroup, FieldLabel } from "@/components/ui/field";

interface InviteData {
    valid: true;
    invitationId: string;
    email: string | null;
}

interface InviteError {
    valid: false;
    reason: string;
}

const validateInviteToken = createServerFn({ method: "GET" })
    .inputValidator((token: string) => token)
    .handler(async ({ data: token }): Promise<InviteData | InviteError> => {
        const [invite] = await db
            .select()
            .from(invitations)
            .where(eq(invitations.token, token))
            .limit(1);

        if (!invite) {
            return { valid: false, reason: "This invite link is invalid." };
        }
        if (invite.acceptedAt) {
            return { valid: false, reason: "This invite link has already been used." };
        }
        if (invite.expiresAt < new Date()) {
            return { valid: false, reason: "This invite link has expired." };
        }

        return { valid: true, invitationId: invite.id, email: invite.email };
    });

const acceptInvitation = createServerFn({ method: "POST" })
    .inputValidator(z.object({ token: z.string().min(1), registeredEmail: z.string().email() }))
    .handler(async ({ data: { token, registeredEmail } }) => {
        // Re-validate the invitation server-side to prevent replay or ID-guessing attacks.
        // This also acts as the authoritative expiry/uniqueness check regardless of when
        // the page was loaded (handles ISSUE-11 and partially mitigates ISSUE-12).
        const [invite] = await db
            .select()
            .from(invitations)
            .where(
                and(
                    eq(invitations.token, token),
                    isNull(invitations.acceptedAt),
                    gt(invitations.expiresAt, new Date())
                )
            )
            .limit(1);

        if (!invite) {
            throw new Error("This invite link is invalid, has already been used, or has expired.");
        }

        // If the invitation was targeted at a specific email, enforce it matches.
        if (invite.email && invite.email.toLowerCase() !== registeredEmail.toLowerCase()) {
            throw new Error("The email used to register does not match this invitation.");
        }

        await db
            .update(invitations)
            .set({ acceptedAt: new Date() })
            .where(eq(invitations.id, invite.id));
    });

export const Route = createFileRoute("/invite/$token")({
    loader: async ({ params }) => {
        return validateInviteToken({ data: params.token });
    },
    component: InvitePage
});

function InvitePage() {
    const invite = Route.useLoaderData();
    const { token } = Route.useParams();
    const router = useRouter();

    const [name, setName] = React.useState("");
    const [email, setEmail] = React.useState(invite.valid && invite.email ? invite.email : "");
    const [password, setPassword] = React.useState("");
    const [confirmPassword, setConfirmPassword] = React.useState("");
    const [error, setError] = React.useState<string | null>(null);
    const [loading, setLoading] = React.useState(false);

    if (!invite.valid) {
        return (
            <div className="flex min-h-screen items-center justify-center px-4">
                <Card className="w-full max-w-sm">
                    <CardHeader>
                        <CardTitle>Invalid invite</CardTitle>
                        <CardDescription>{invite.reason}</CardDescription>
                    </CardHeader>
                    <CardContent>
                        <Button variant="outline" onClick={() => router.navigate({ to: "/login" })}>
                            Go to sign in
                        </Button>
                    </CardContent>
                </Card>
            </div>
        );
    }

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setError(null);

        if (password.length < 8) {
            setError("Password must be at least 8 characters.");
            return;
        }
        if (password !== confirmPassword) {
            setError("Passwords do not match.");
            return;
        }

        setLoading(true);
        try {
            const result = await signUp.email({ email, password, name });
            if (result.error) {
                setError(result.error.message ?? "Registration failed. Please try again.");
            } else {
                // Re-validate and mark the invitation as used server-side.
                // Passing the token (not just the ID) so the server can re-check
                // expiry and email match — guards against ID-guessing attacks.
                //
                // Note: there is a small race window between signUp() succeeding
                // and acceptInvitation() completing. If acceptInvitation fails
                // (network error, server restart), the user account is created but
                // the invite remains pending. A fully atomic solution requires
                // moving registration into a single server transaction with invite
                // acceptance, which would require a Better-Auth API extension.
                await acceptInvitation({ data: { token, registeredEmail: email } });
                await router.navigate({ to: "/" });
            }
        } catch {
            setError("An unexpected error occurred. Please try again.");
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="flex min-h-screen items-center justify-center px-4">
            <Card className="w-full max-w-sm">
                <CardHeader>
                    <CardTitle>You&apos;ve been invited</CardTitle>
                    <CardDescription>Create your account to join the workspace.</CardDescription>
                </CardHeader>
                <CardContent>
                    <form onSubmit={handleSubmit}>
                        <FieldGroup>
                            <Field>
                                <FieldLabel htmlFor="invite-name">Display name</FieldLabel>
                                <Input
                                    id="invite-name"
                                    type="text"
                                    autoComplete="name"
                                    required
                                    minLength={2}
                                    maxLength={50}
                                    value={name}
                                    onChange={(e) => setName(e.target.value)}
                                    placeholder="Your name"
                                />
                            </Field>
                            <Field>
                                <FieldLabel htmlFor="invite-email">Email</FieldLabel>
                                <Input
                                    id="invite-email"
                                    type="email"
                                    autoComplete="email"
                                    required
                                    value={email}
                                    onChange={(e) => setEmail(e.target.value)}
                                    placeholder="you@example.com"
                                    readOnly={!!invite.email}
                                />
                            </Field>
                            <Field>
                                <FieldLabel htmlFor="invite-password">Password</FieldLabel>
                                <Input
                                    id="invite-password"
                                    type="password"
                                    autoComplete="new-password"
                                    required
                                    minLength={8}
                                    value={password}
                                    onChange={(e) => setPassword(e.target.value)}
                                    placeholder="At least 8 characters"
                                />
                            </Field>
                            <Field>
                                <FieldLabel htmlFor="invite-confirm">Confirm password</FieldLabel>
                                <Input
                                    id="invite-confirm"
                                    type="password"
                                    autoComplete="new-password"
                                    required
                                    value={confirmPassword}
                                    onChange={(e) => setConfirmPassword(e.target.value)}
                                    placeholder="Re-enter your password"
                                />
                            </Field>
                            {error && <p className="text-destructive text-sm">{error}</p>}
                            <Button type="submit" className="w-full" disabled={loading}>
                                {loading ? "Creating account…" : "Create account"}
                            </Button>
                        </FieldGroup>
                    </form>
                </CardContent>
            </Card>
        </div>
    );
}
