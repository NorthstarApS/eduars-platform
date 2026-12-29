import { Link } from "@tanstack/react-router";
import type { ReactNode } from "react";
import { copyFor } from "../lib/copy";
import { MARKETING_LOCALES, NUMIO_APP_PATH, localePath, type Locale } from "../lib/site";

export function Shell({
  locale,
  current,
  children,
}: {
  locale: Locale;
  current: string;
  children: ReactNode;
}) {
  const copy = copyFor(locale);
  const item = (path: string, label: string) => (
    <Link to={localePath(locale, path)} aria-current={current === path ? "page" : undefined}>
      {label}
    </Link>
  );

  return (
    <>
      <a className="skip" href="#indhold">
        {copy.skip}
      </a>
      <header className="site-header">
        <div className="wrap nav">
          <Link to={localePath(locale)} className="brand">
            <img src="/brand/eduars-logo.png" alt="" width={40} height={40} />
            <span>
              eduars.
              <small>Better tools. Better teaching.</small>
            </span>
          </Link>
          <nav className="nav-links" aria-label="Eduars">
            {item("/", copy.nav.home)}
            {item("/software/", copy.nav.software)}
            <Link to={localePath(locale, "/klasse/")}>{copy.nav.classroom}</Link>
            {item("/numio/", copy.nav.numio)}
            {item("/numio/features/", copy.nav.features)}
            {item("/guides/", copy.nav.guides)}
            {item("/about/", copy.nav.about)}
            {item("/contact/", copy.nav.contact)}
            <a className="btn" href={NUMIO_APP_PATH}>
              {copy.nav.open}
            </a>
            <span className="lang">
              {MARKETING_LOCALES.map((code) => (
                <Link key={code} to={localePath(code, current === "/" ? "/" : current)}>
                  {code.slice(0, 2)}
                </Link>
              ))}
            </span>
          </nav>
        </div>
      </header>
      <main id="indhold">{children}</main>
      <footer className="site-footer">
        <div className="wrap footer-grid">
          <div>
            <strong>eduars.</strong>
            <p className="muted">{copy.footerTag}</p>
            <p className="muted">Viniko · Rundtoften 22 · 5750 Ringe · CVR 44072122</p>
          </div>
          <div>
            {item("/numio/geometry/", copy.nav.features)}
            <br />
            {item("/numio/graphs/", copy.nav.graphs)}
            <br />
            {item("/numio/3d/", copy.nav.threeD)}
            <br />
            {item("/numio/teaching/", copy.nav.teaching)}
          </div>
          <div>
            {item("/privacy/", copy.nav.privacy)}
            <br />
            {item("/contact/", copy.nav.contact)}
            <br />
            <a href={NUMIO_APP_PATH}>{copy.nav.open}</a>
          </div>
        </div>
      </footer>
    </>
  );
}

export function Shot({ src, alt, caption }: { src: string; alt: string; caption: string }) {
  return (
    <figure className="shot panel">
      <img src={src} alt={alt} width={1440} height={900} />
      <figcaption className="muted">{caption}</figcaption>
    </figure>
  );
}
