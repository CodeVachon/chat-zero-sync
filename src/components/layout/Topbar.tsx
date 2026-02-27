import { Hash } from "lucide-react";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { getInitials } from "@/lib/avatar-utils";
import { contrastForeground } from "@/lib/color-utils";

// ---------------------------------------------------------------------------
// Channel topbar
// ---------------------------------------------------------------------------

interface ChannelTopbarProps {
    name: string;
    description?: string | null;
    memberCount?: number;
    actions?: React.ReactNode;
}

export function ChannelTopbar({ name, description, memberCount, actions }: ChannelTopbarProps) {
    return (
        <div className="flex h-14 shrink-0 items-center gap-3 border-b px-4">
            <div className="flex items-center gap-1.5 min-w-0">
                <Hash className="h-5 w-5 shrink-0 text-muted-foreground" />
                <span className="font-semibold truncate">{name}</span>
            </div>

            {description && (
                <>
                    <div className="mx-1 h-4 w-px bg-border shrink-0" />
                    <p className="text-sm text-muted-foreground truncate hidden sm:block">
                        {description}
                    </p>
                </>
            )}

            {memberCount !== undefined && (
                <Badge variant="secondary" className="shrink-0 ml-1 hidden sm:flex">
                    {memberCount} {memberCount === 1 ? "member" : "members"}
                </Badge>
            )}

            {/* Right-side actions slot */}
            {actions && <div className="ml-auto flex items-center gap-2">{actions}</div>}
        </div>
    );
}

// ---------------------------------------------------------------------------
// DM topbar
// ---------------------------------------------------------------------------

interface DmTopbarProps {
    displayName: string;
    primaryColor?: string;
    actions?: React.ReactNode;
}

export function DmTopbar({ displayName, primaryColor = "#06b6d4", actions }: DmTopbarProps) {
    return (
        <div className="flex h-14 shrink-0 items-center gap-3 border-b px-4">
            <Avatar className="h-7 w-7 shrink-0 text-xs">
                <AvatarFallback
                    style={{
                        backgroundColor: primaryColor,
                        color: contrastForeground(primaryColor)
                    }}
                >
                    {getInitials(displayName)}
                </AvatarFallback>
            </Avatar>
            <span className="font-semibold truncate">{displayName}</span>

            {actions && <div className="ml-auto flex items-center gap-2">{actions}</div>}
        </div>
    );
}
