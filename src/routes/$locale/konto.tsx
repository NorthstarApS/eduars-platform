import { Outlet, createFileRoute, notFound } from "@tanstack/react-router";
import { isLocale } from "../../lib/site";

export const Route = createFileRoute("/$locale/konto")({
  head: () => ({ meta: [{ name: "robots", content: "noindex, nofollow" }] }),
  beforeLoad: ({ params }) => {
    if (!isLocale(params.locale)) throw notFound();
  },
  component: () => <Outlet />,
});
