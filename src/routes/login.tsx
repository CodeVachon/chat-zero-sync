import * as React from "react";
import { createFileRoute, Link, redirect } from "@tanstack/react-router";
import { useRouter } from "@tanstack/react-router";
import { createServerFn } from "@tanstack/react-start";
import { getRequest } from "@tanstack/react-start/server";
import { auth } from "@/lib/auth";
import { signIn } from "@/lib/auth-client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Field, FieldGroup, FieldLabel } from "@/components/ui/field";

const checkSession = createServerFn().handler(async () => {
    const request = getRequest();
    const session = await auth.api.getSession({ headers: request.headers });
    return !!session;
});

export const Route = createFileRoute("/login")({
    beforeLoad: async () => {
        const hasSession = await checkSession();
        if (hasSession) {
            throw redirect({ to: "/" });
        }
    },
    component: LoginPage
});

function LoginPage() {
    const router = useRouter();
    const [email, setEmail] = React.useState("");
    const [password, setPassword] = React.useState("");
    const [error, setError] = React.useState<string | null>(null);
    const [loading, setLoading] = React.useState(false);

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setError(null);
        setLoading(true);

        try {
            const result = await signIn.email({ email, password });
            if (result.error) {
                setError(result.error.message ?? "Invalid email or password.");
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
                    <CardTitle>Sign in</CardTitle>
                    <CardDescription>Enter your email and password to continue.</CardDescription>
                </CardHeader>
                <CardContent>
                    <form onSubmit={handleSubmit}>
                        <FieldGroup>
                            <Field>
                                <FieldLabel htmlFor="login-email">Email</FieldLabel>
                                <Input
                                    id="login-email"
                                    type="email"
                                    autoComplete="email"
                                    required
                                    value={email}
                                    onChange={(e) => setEmail(e.target.value)}
                                    placeholder="you@example.com"
                                />
                            </Field>
                            <Field>
                                <FieldLabel htmlFor="login-password">Password</FieldLabel>
                                <Input
                                    id="login-password"
                                    type="password"
                                    autoComplete="current-password"
                                    required
                                    value={password}
                                    onChange={(e) => setPassword(e.target.value)}
                                    placeholder="••••••••"
                                />
                            </Field>
                            {error && <p className="text-destructive text-sm">{error}</p>}
                            <Button type="submit" className="w-full" disabled={loading}>
                                {loading ? "Signing in…" : "Sign in"}
                            </Button>
                            <p className="text-muted-foreground text-center text-sm">
                                Don&apos;t have an account?{" "}
                                <Link to="/register" className="text-primary underline">
                                    Register
                                </Link>
                            </p>
                        </FieldGroup>
                    </form>
                </CardContent>
            </Card>
        </div>
    );
}
