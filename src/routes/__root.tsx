import { HeadContent, Outlet, Scripts, createRootRoute, useRouterState } from "@tanstack/react-router";
import type { ReactNode } from "react";
import appCss from "../styles.css?url";

export const Route = createRootRoute({
  head: () => ({
    meta: [
      { charSet: "utf-8" },
      { name: "viewport", content: "width=device-width, initial-scale=1" },
    ],
    links: [
      { rel: "stylesheet", href: appCss },
      { rel: "icon", href: "/favicon.png" },
      { rel: "apple-touch-icon", href: "/apple-touch-icon.png" },
    ],
  }),
  component: RootComponent,
  notFoundComponent: NotFound,
});

function htmlLang(pathname: string) {
  if (pathname.startsWith("/da-dk")) return "da-DK";
  if (pathname.startsWith("/en-gb")) return "en-GB";
  if (pathname.startsWith("/de-de")) return "de-DE";
  return "en";
}

function RootDocument({ children }: { children: ReactNode }) {
  const pathname = useRouterState({ select: (state) => state.location.pathname });
  return (
    <html lang={htmlLang(pathname)}>
      <head>
        <HeadContent />
      </head>
      <body>
        {children}
        <Scripts />
      </body>
    </html>
  );
}

function RootComponent() {
  return (
    <RootDocument>
      <Outlet />
    </RootDocument>
  );
}

function NotFound() {
  return (
    <RootDocument>
      <main className="wrap section">
        <h1>Page not found</h1>
        <p>This address does not match an Eduars page.</p>
        <p>
          <a href="/">eduars.com</a> · <a href="/da-dk/">Dansk</a> · <a href="/en-gb/">English</a> ·{" "}
          <a href="/de-de/">Deutsch</a>
        </p>
      </main>
    </RootDocument>
  );
}
