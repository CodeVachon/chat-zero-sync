import { useState } from "react";
import { toast } from "sonner";
import { useZero } from "@/hooks/useZero";
import { usePrimaryColor } from "@/hooks/usePrimaryColor";
import { mutators } from "@/zero/mutators";
import { useUserPreferences } from "@/context/UserPreferencesContext";
import type { DateFormat, TimeFormat, ThemePreference } from "@/context/UserPreferencesContext";
import { ColorPicker } from "@/components/settings/ColorPicker";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue
} from "@/components/ui/select";
import { formatMessageTime, formatDateSeparator } from "@/lib/format-date";
import { cn } from "@/lib/utils";
import { Sun, Moon, Monitor } from "lucide-react";

// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------

export function ProfileSettingsForm() {
    const zero = useZero();
    const prefs = useUserPreferences();

    // Local form state — initialized from the context
    const [displayName, setDisplayName] = useState(prefs.displayName);
    const [primaryColor, setPrimaryColor] = useState(prefs.primaryColor);
    const [dateFormat, setDateFormat] = useState<DateFormat>(prefs.dateFormat);
    const [timeFormat, setTimeFormat] = useState<TimeFormat>(prefs.timeFormat);
    const [theme, setTheme] = useState<ThemePreference>(prefs.theme);

    const [isSaving, setIsSaving] = useState(false);
    const [nameError, setNameError] = useState<string | null>(null);

    // Apply the locally selected color as a live preview on :root
    usePrimaryColor(primaryColor);

    const validateName = (val: string) => {
        const trimmed = val.trim();
        if (trimmed.length < 2) return "Display name must be at least 2 characters";
        if (trimmed.length > 50) return "Display name must be 50 characters or fewer";
        return null;
    };

    const handleSave = async (e: React.FormEvent) => {
        e.preventDefault();

        const trimmedName = displayName.trim();
        const nameErr = validateName(trimmedName);
        if (nameErr) {
            setNameError(nameErr);
            return;
        }

        setIsSaving(true);
        try {
            await zero.mutate(
                mutators.userPreferences.update({
                    displayName: trimmedName,
                    primaryColor,
                    dateFormat,
                    timeFormat,
                    theme
                })
            );
            toast.success("Preferences saved");
        } catch (err) {
            toast.error(err instanceof Error ? err.message : "Failed to save preferences");
        } finally {
            setIsSaving(false);
        }
    };

    const now = Date.now();
    const datePreview = formatDateSeparator(now, dateFormat);
    const timePreview = formatMessageTime(now, timeFormat);

    return (
        <form onSubmit={(e) => void handleSave(e)} className="flex flex-col gap-6 max-w-lg">
            {/* ----------------------------------------------------------------
                Display Name
            ---------------------------------------------------------------- */}
            <Card>
                <CardHeader>
                    <CardTitle>Display Name</CardTitle>
                    <CardDescription>
                        This is how others will see you in channels and messages.
                    </CardDescription>
                </CardHeader>
                <CardContent className="flex flex-col gap-2">
                    <Label htmlFor="display-name">Display name</Label>
                    <Input
                        id="display-name"
                        value={displayName}
                        onChange={(e) => {
                            setDisplayName(e.target.value);
                            setNameError(null);
                        }}
                        maxLength={50}
                        placeholder="Your name"
                        aria-invalid={nameError != null}
                    />
                    {nameError ? (
                        <p className="text-destructive text-xs">{nameError}</p>
                    ) : (
                        <p className="text-muted-foreground text-xs">2–50 characters, required</p>
                    )}
                </CardContent>
            </Card>

            {/* ----------------------------------------------------------------
                Accent Color
            ---------------------------------------------------------------- */}
            <Card>
                <CardHeader>
                    <CardTitle>Accent Color</CardTitle>
                    <CardDescription>
                        Customizes buttons, links, and highlights throughout the app.
                    </CardDescription>
                </CardHeader>
                <CardContent className="flex flex-col gap-4">
                    <ColorPicker value={primaryColor} onChange={setPrimaryColor} />

                    {/* Live preview */}
                    <Separator />
                    <div className="flex items-center gap-3">
                        <p className="text-sm text-muted-foreground">Preview:</p>
                        <Button
                            type="button"
                            size="sm"
                            style={{
                                backgroundColor: primaryColor,
                                color: "var(--primary-foreground)"
                            }}
                            className="pointer-events-none"
                        >
                            Send message
                        </Button>
                        <div
                            className="rounded-full px-2 py-0.5 text-xs font-medium"
                            style={{
                                backgroundColor: primaryColor,
                                color: "var(--primary-foreground)"
                            }}
                        >
                            Online
                        </div>
                    </div>
                </CardContent>
            </Card>

            {/* ----------------------------------------------------------------
                Theme
            ---------------------------------------------------------------- */}
            <Card>
                <CardHeader>
                    <CardTitle>Theme</CardTitle>
                    <CardDescription>
                        Choose between light mode, dark mode, or follow your system preference.
                    </CardDescription>
                </CardHeader>
                <CardContent>
                    <div className="flex gap-2">
                        {(
                            [
                                { value: "light", label: "Light", icon: Sun },
                                { value: "dark", label: "Dark", icon: Moon },
                                { value: "system", label: "System", icon: Monitor }
                            ] as const
                        ).map(({ value, label, icon: Icon }) => (
                            <button
                                key={value}
                                type="button"
                                onClick={() => setTheme(value)}
                                className={cn(
                                    "flex items-center gap-2 rounded-md border px-4 py-2 text-sm transition-colors",
                                    theme === value
                                        ? "border-primary bg-primary text-primary-foreground"
                                        : "border-input hover:bg-accent hover:text-accent-foreground"
                                )}
                            >
                                <Icon className="h-4 w-4" />
                                {label}
                            </button>
                        ))}
                    </div>
                </CardContent>
            </Card>

            {/* ----------------------------------------------------------------
                Date & Time
            ---------------------------------------------------------------- */}
            <Card>
                <CardHeader>
                    <CardTitle>Date &amp; Time</CardTitle>
                    <CardDescription>
                        Controls how timestamps appear on messages across the app.
                    </CardDescription>
                </CardHeader>
                <CardContent className="flex flex-col gap-5">
                    {/* Date format */}
                    <div className="flex flex-col gap-2">
                        <Label>Date format</Label>
                        <Select
                            value={dateFormat}
                            onValueChange={(v) => setDateFormat(v as DateFormat)}
                        >
                            <SelectTrigger className="w-48">
                                <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                                <SelectItem value="MM/DD/YYYY">MM/DD/YYYY</SelectItem>
                                <SelectItem value="DD/MM/YYYY">DD/MM/YYYY</SelectItem>
                                <SelectItem value="YYYY-MM-DD">YYYY-MM-DD</SelectItem>
                            </SelectContent>
                        </Select>
                        <p className="text-muted-foreground text-xs">
                            Preview:{" "}
                            <span className="font-medium text-foreground">{datePreview}</span>
                        </p>
                    </div>

                    <Separator />

                    {/* Time format */}
                    <div className="flex flex-col gap-2">
                        <Label>Time format</Label>
                        <div className="flex gap-2">
                            {(["12h", "24h"] as const).map((fmt) => (
                                <button
                                    key={fmt}
                                    type="button"
                                    onClick={() => setTimeFormat(fmt)}
                                    className={cn(
                                        "rounded-md border px-3 py-1.5 text-sm transition-colors",
                                        timeFormat === fmt
                                            ? "border-primary bg-primary text-primary-foreground"
                                            : "border-input hover:bg-accent hover:text-accent-foreground"
                                    )}
                                >
                                    {fmt === "12h" ? "12-hour" : "24-hour"}
                                </button>
                            ))}
                        </div>
                        <p className="text-muted-foreground text-xs">
                            Preview:{" "}
                            <span className="font-medium text-foreground">{timePreview}</span>
                        </p>
                    </div>
                </CardContent>
            </Card>

            {/* ----------------------------------------------------------------
                Save button
            ---------------------------------------------------------------- */}
            <div className="flex justify-end">
                <Button type="submit" disabled={isSaving}>
                    {isSaving ? "Saving…" : "Save preferences"}
                </Button>
            </div>
        </form>
    );
}
