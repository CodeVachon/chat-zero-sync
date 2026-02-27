import * as React from "react";
import { createFileRoute, Link, redirect } from "@tanstack/react-router";
import { useRouter } from "@tanstack/react-router";
import { createServerFn } from "@tanstack/react-start";
import { getRequest } from "@tanstack/react-start/server";
import { auth } from "@/lib/auth";
import { signUp } from "@/lib/auth-client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Field, FieldGroup, FieldLabel } from "@/components/ui/field";

const checkSession = createServerFn().handler(async () => {
    const request = getRequest();
    const session = await auth.api.getSession({ headers: request.headers });
    return !!session;
});

export const Route = createFileRoute("/register")({
    beforeLoad: async () => {
        const hasSession = await checkSession();
        if (hasSession) {
            throw redirect({ to: "/" });
        }
    },
    component: RegisterPage
});

function RegisterPage() {
    const router = useRouter();
    const [name, setName] = React.useState("");
    const [email, setEmail] = React.useState("");
    const [password, setPassword] = React.useState("");
    const [confirmPassword, setConfirmPassword] = React.useState("");
    const [error, setError] = React.useState<string | null>(null);
    const [loading, setLoading] = React.useState(false);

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
                    <CardTitle>Create an account</CardTitle>
                    <CardDescription>Fill in your details to join the workspace.</CardDescription>
                </CardHeader>
                <CardContent>
                    <form onSubmit={handleSubmit}>
                        <FieldGroup>
                            <Field>
                                <FieldLabel htmlFor="register-name">Display name</FieldLabel>
                                <Input
                                    id="register-name"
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
                                <FieldLabel htmlFor="register-email">Email</FieldLabel>
                                <Input
                                    id="register-email"
                                    type="email"
                                    autoComplete="email"
                                    required
                                    value={email}
                                    onChange={(e) => setEmail(e.target.value)}
                                    placeholder="you@example.com"
                                />
                            </Field>
                            <Field>
                                <FieldLabel htmlFor="register-password">Password</FieldLabel>
                                <Input
                                    id="register-password"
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
                                <FieldLabel htmlFor="register-confirm">Confirm password</FieldLabel>
                                <Input
                                    id="register-confirm"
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
                            <p className="text-muted-foreground text-center text-sm">
                                Already have an account?{" "}
                                <Link to="/login" className="text-primary underline">
                                    Sign in
                                </Link>
                            </p>
                        </FieldGroup>
                    </form>
                </CardContent>
            </Card>
        </div>
    );
}
