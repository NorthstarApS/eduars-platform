import { createFileRoute } from "@tanstack/react-router";
import { orgJsonLd, seoHead, websiteJsonLd } from "../lib/seo";

export const Route = createFileRoute("/")({
  head: () =>
    seoHead({
      path: "/",
      title: "Eduars – Better tools. Better teaching.",
      description:
        "Eduars is Viniko’s platform for digital teaching tools. Choose Danish, English or German. Numio is the maths board.",
      jsonLd: [orgJsonLd(), websiteJsonLd()],
    }),
  component: RootHome,
});

function RootHome() {
  return (
    <main className="wrap section">
      <p className="kicker">Eduars</p>
      <h1>Better tools. Better teaching.</h1>
      <p className="lead">
        Eduars gathers digital tools for teaching. Numio is the maths board. Choose a language to read the product pages.
        There is no automatic country redirect.
      </p>
      <div className="grid three">
        <a className="card" href="/da-dk/">
          <h2>Dansk</h2>
          <p>Bedre værktøjer. Bedre undervisning.</p>
        </a>
        <a className="card" href="/en-gb/">
          <h2>English</h2>
          <p>Better tools. Better teaching.</p>
        </a>
        <a className="card" href="/de-de/">
          <h2>Deutsch</h2>
          <p>Bessere Werkzeuge. Besserer Unterricht.</p>
        </a>
      </div>
      <p>
        <a className="btn" href="/numio/">
          Open Numio
        </a>
      </p>
    </main>
  );
}
