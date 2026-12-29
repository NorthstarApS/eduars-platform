import { HeadContent, Outlet, Scripts, createRootRoute, useRouterState } from "@tanstack/react-router";
import type { ReactNode } from "react";
import { HREFLANG, isLocale } from "../lib/site";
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
  const first = pathname.split("/").filter(Boolean)[0];
  if (first && isLocale(first)) return HREFLANG[first];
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
          <a href="/de-de/">Deutsch</a> · <a href="/sv-se/klasse/">Svenska</a> · <a href="/nb-no/klasse/">Norsk</a>
        </p>
      </main>
    </RootDocument>
  );
}
