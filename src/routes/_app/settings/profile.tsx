import { createFileRoute } from "@tanstack/react-router";
import { ProfileSettingsForm } from "@/components/settings/ProfileSettingsForm";

export const Route = createFileRoute("/_app/settings/profile")({
    component: SettingsProfile
});

function SettingsProfile() {
    return (
        <div className="flex flex-1 flex-col overflow-auto p-6">
            <div className="mb-8">
                <h1 className="text-2xl font-semibold mb-1">Profile &amp; Preferences</h1>
                <p className="text-muted-foreground text-sm">
                    Manage your display name, accent color, and date/time formats.
                </p>
            </div>

            <ProfileSettingsForm />
        </div>
    );
}
