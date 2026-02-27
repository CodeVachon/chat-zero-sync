import { createFileRoute } from "@tanstack/react-router";
import { requireAdmin } from "@/lib/auth-utils";
import { AdminLayout } from "@/components/admin/AdminLayout";
import { listUsers } from "@/components/admin/UserManagementPanel";
import { listInvitations } from "@/components/admin/InvitationPanel";
import { listAllChannels } from "@/components/admin/ChannelManagementPanel";

export const Route = createFileRoute("/_app/admin/")({
    beforeLoad: ({ context }) => {
        requireAdmin(context);
    },
    loader: async () => {
        const [users, invitations, channels] = await Promise.all([
            listUsers(),
            listInvitations(),
            listAllChannels()
        ]);
        return { users, invitations, channels };
    },
    component: AdminPanel
});

function AdminPanel() {
    const { users, invitations, channels } = Route.useLoaderData();
    const { session } = Route.useRouteContext();

    return (
        <AdminLayout
            users={users}
            channels={channels}
            invitations={invitations}
            currentUserId={session.user.id}
        />
    );
}
