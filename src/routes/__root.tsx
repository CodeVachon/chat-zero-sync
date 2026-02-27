import { lazy, Suspense } from "react";
import { HeadContent, Scripts, createRootRouteWithContext } from "@tanstack/react-router";
import { Toaster } from "sonner";
import type { RouterContext } from "@/lib/auth-utils";

import appCss from "../styles.css?url";

// Lazy-load devtools only in development. Using dynamic import() means Vite's
// static analysis of import.meta.env.DEV in production builds will eliminate
// this entire import from the production bundle — keeping it out of the chunk.
const DevTools = import.meta.env.DEV
    ? lazy(() =>
          Promise.all([
              import("@tanstack/react-devtools"),
              import("@tanstack/react-router-devtools")
          ]).then(([{ TanStackDevtools }, { TanStackRouterDevtoolsPanel }]) => ({
              default: function DevToolsInner() {
                  return (
                      <TanStackDevtools
                          config={{ position: "bottom-right" }}
                          plugins={[
                              {
                                  name: "Tanstack Router",
                                  render: <TanStackRouterDevtoolsPanel />
                              }
                          ]}
                      />
                  );
              }
          }))
      )
    : null;

export const Route = createRootRouteWithContext<RouterContext>()({
    head: () => ({
        meta: [
            { charSet: "utf-8" },
            { name: "viewport", content: "width=device-width, initial-scale=1" },
            { title: "Chat Zero Sync" }
        ],
        links: [{ rel: "stylesheet", href: appCss }]
    }),

    shellComponent: RootDocument
});

function RootDocument({ children }: { children: React.ReactNode }) {
    return (
        <html lang="en">
            <head>
                <HeadContent />
            </head>
            <body>
                {children}
                <Toaster position="bottom-right" richColors />
                {import.meta.env.DEV && DevTools && (
                    <Suspense fallback={null}>
                        <DevTools />
                    </Suspense>
                )}
                <Scripts />
            </body>
        </html>
    );
}
