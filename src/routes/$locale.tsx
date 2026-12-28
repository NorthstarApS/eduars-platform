import { Outlet, createFileRoute, notFound } from "@tanstack/react-router";
import { isLocale } from "../lib/site";

export const Route = createFileRoute("/$locale")({
  beforeLoad: ({ params }) => {
    if (!isLocale(params.locale)) throw notFound();
  },
  component: () => <Outlet />,
});
