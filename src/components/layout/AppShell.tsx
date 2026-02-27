import { useState } from "react";
import { Outlet } from "@tanstack/react-router";
import { Menu } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetTitle } from "@/components/ui/sheet";
import { Sidebar } from "@/components/layout/Sidebar";
import type { Session, User } from "@/lib/auth";

interface AppShellProps {
    session: { session: Session; user: User };
}

export function AppShell({ session }: AppShellProps) {
    const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);

    return (
        <div className="flex h-screen overflow-hidden">
            {/* Desktop sidebar — always visible */}
            <aside className="hidden md:flex w-60 shrink-0 flex-col border-r bg-sidebar">
                <Sidebar session={session} />
            </aside>

            {/* Mobile sidebar — Sheet drawer */}
            <Sheet open={mobileSidebarOpen} onOpenChange={setMobileSidebarOpen}>
                <SheetContent side="left" className="w-60 p-0">
                    <SheetTitle className="sr-only">Navigation</SheetTitle>
                    <Sidebar session={session} onNavigate={() => setMobileSidebarOpen(false)} />
                </SheetContent>
            </Sheet>

            {/* Main content area */}
            <div className="flex flex-1 flex-col overflow-hidden">
                {/* Mobile topbar toggle */}
                <div className="flex items-center border-b px-4 py-2 md:hidden">
                    <Button
                        variant="ghost"
                        size="icon"
                        onClick={() => setMobileSidebarOpen(true)}
                        aria-label="Open navigation"
                    >
                        <Menu className="h-5 w-5" />
                    </Button>
                </div>

                {/* Page content — channel/DM views slot in here */}
                <main className="flex flex-1 flex-col overflow-hidden">
                    <Outlet />
                </main>
            </div>
        </div>
    );
}
