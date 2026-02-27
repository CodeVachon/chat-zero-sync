import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@rocicorp/zero/react";
import { queries } from "@/zero/queries";
import { DmTopbar } from "@/components/layout/Topbar";
import { DmMessageList } from "@/components/dm/DmMessageList";
import { MessageComposer } from "@/components/messaging/MessageComposer";
import { useZero } from "@/hooks/useZero";

export const Route = createFileRoute("/_app/dm/$conversationId")({
    component: DmView
});

function DmView() {
    const { conversationId } = Route.useParams();
    const zero = useZero();
    const currentUserId = zero.userID;

    const [conversations] = useQuery(queries.dmConversations());
    const [allUsers] = useQuery(queries.users());

    const conversation = conversations.find((c) => c.id === conversationId);

    const otherUserId =
        conversation && currentUserId
            ? conversation.user1Id === currentUserId
                ? conversation.user2Id
                : conversation.user1Id
            : null;

    const otherUser = otherUserId ? allUsers.find((u) => u.id === otherUserId) : null;

    if (!conversation || !otherUser) {
        return (
            <div className="flex flex-1 flex-col">
                <div className="flex flex-1 items-center justify-center text-muted-foreground text-sm">
                    Conversation not found or you don&apos;t have access.
                </div>
            </div>
        );
    }

    return (
        <div className="flex flex-1 flex-col overflow-hidden">
            {/* Topbar */}
            <DmTopbar displayName={otherUser.name} />

            {/* Message list */}
            <DmMessageList conversationId={conversationId} />

            {/* Composer */}
            <div className="shrink-0 px-4 py-3">
                <MessageComposer
                    mode="dm"
                    conversationId={conversationId}
                    placeholder={`Message ${otherUser.name}`}
                />
            </div>
        </div>
    );
}
