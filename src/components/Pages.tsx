import { Link } from "@tanstack/react-router";
import { FeatureExplorer } from "./FeatureExplorer";
import { Shell, Shot } from "./Shell";
import { copyFor } from "../lib/copy";
import { NUMIO_APP_PATH, localePath, type Locale } from "../lib/site";

export function HomePage({ locale }: { locale: Locale }) {
  const copy = copyFor(locale);
  return (
    <Shell locale={locale} current="/">
      <div className="wrap">
        <section className="hero">
          <div>
            <p className="kicker">{copy.home.kicker}</p>
            <h1>{copy.home.h1}</h1>
            <p className="lead">{copy.home.lead}</p>
            <div className="actions">
              <Link className="btn" to={localePath(locale, "/numio/")}>
                {copy.home.ctaPrimary}
              </Link>
              <a className="btn quiet" href={NUMIO_APP_PATH}>
                {copy.home.ctaSecondary}
              </a>
              <Link className="btn quiet" to={localePath(locale, "/klasse/")}>
                {copy.nav.classroom}
              </Link>
            </div>
          </div>
          <div className="hero-card">
            <img src="/screenshots/numio-hero.png" alt="Numio maths board with geometry tools" width={1440} height={900} />
          </div>
        </section>
        <section className="section">
          <h2>{copy.home.productTitle}</h2>
          <p>{copy.home.productBody}</p>
          <p className="note">{copy.home.reserved}</p>
        </section>
      </div>
    </Shell>
  );
}

export function SoftwarePage({ locale }: { locale: Locale }) {
  const copy = copyFor(locale);
  return (
    <Shell locale={locale} current="/software/">
      <div className="wrap section">
        <h1>{copy.software.h1}</h1>
        <p className="lead">{copy.software.lead}</p>
        {copy.software.body.map((p) => (
          <p key={p}>{p}</p>
        ))}
        <p>
          <Link to={localePath(locale, "/numio/")}>Numio</Link>
        </p>
      </div>
    </Shell>
  );
}

export function NumioPage({ locale }: { locale: Locale }) {
  const copy = copyFor(locale);
  return (
    <Shell locale={locale} current="/numio/">
      <div className="wrap">
        <section className="hero">
          <div>
            <p className="kicker">{copy.numio.kicker}</p>
            <h1>{copy.numio.h1}</h1>
            <p className="lead">{copy.numio.lead}</p>
            <div className="actions">
              <a className="btn" href={NUMIO_APP_PATH}>
                {copy.numio.open}
              </a>
              <Link className="btn quiet" to={localePath(locale, "/numio/features/")}>
                {copy.numio.explore}
              </Link>
            </div>
          </div>
          <div className="hero-card">
            <img src="/screenshots/numio-hero.png" alt="Numio board in the browser" width={1440} height={900} />
          </div>
        </section>
        <section className="section">
          <h2>{copy.numio.moreTitle}</h2>
          {copy.numio.moreBody.map((p) => (
            <p key={p}>{p}</p>
          ))}
        </section>
        <section className="section">
          <h2>{copy.numio.featuresTitle}</h2>
          <FeatureExplorer copy={copy} />
        </section>
        <section className="section grid two">
          <Shot src="/screenshots/numio-geometry.png" alt="Numio geometry example with a triangle" caption={copy.geometry.example} />
          <Shot src="/screenshots/numio-graphs.png" alt="Numio graphs intersecting at (1, 3)" caption={copy.graphs.example} />
        </section>
        <section className="section">
          <h2>{copy.numio.teachTitle}</h2>
          <p>{copy.numio.teachBody}</p>
          <h2>{copy.numio.devicesTitle}</h2>
          <div className="grid three">
            <Shot src="/screenshots/numio-desktop.png" alt="Numio on a desktop viewport" caption="1440" />
            <Shot src="/screenshots/numio-tablet.png" alt="Numio on a tablet viewport" caption="768" />
            <Shot src="/screenshots/numio-phone.png" alt="Numio on a phone viewport" caption="375" />
          </div>
        </section>
        <section className="section faq">
          <h2>FAQ</h2>
          {copy.numio.faqs.map((item) => (
            <details key={item.q}>
              <summary>{item.q}</summary>
              <p>{item.a}</p>
            </details>
          ))}
        </section>
        <section className="section panel">
          <h2>{copy.numio.ctaTitle}</h2>
          <p>{copy.numio.ctaBody}</p>
          <a className="btn" href={NUMIO_APP_PATH}>
            {copy.numio.open}
          </a>
        </section>
      </div>
    </Shell>
  );
}

export function FeaturesPage({ locale }: { locale: Locale }) {
  const copy = copyFor(locale);
  return (
    <Shell locale={locale} current="/numio/features/">
      <div className="wrap section">
        <h1>{copy.features.h1}</h1>
        <p className="lead">{copy.features.lead}</p>
        <FeatureExplorer copy={copy} />
        <p>
          <Link to={localePath(locale, "/numio/geometry/")}>{copy.geometry.h1}</Link>
          {" · "}
          <Link to={localePath(locale, "/numio/graphs/")}>{copy.graphs.h1}</Link>
          {" · "}
          <Link to={localePath(locale, "/numio/3d/")}>{copy.threeD.h1}</Link>
        </p>
      </div>
    </Shell>
  );
}

export function GeometryPage({ locale }: { locale: Locale }) {
  const copy = copyFor(locale);
  return (
    <Shell locale={locale} current="/numio/geometry/">
      <div className="wrap section">
        <h1>{copy.geometry.h1}</h1>
        <p className="lead">{copy.geometry.lead}</p>
        {copy.geometry.body.map((p) => (
          <p key={p}>{p}</p>
        ))}
        <p>{copy.geometry.example}</p>
        <Shot src="/screenshots/numio-geometry.png" alt="Triangle with measured angles on the Numio board" caption={copy.geometry.example} />
        <Shot src="/screenshots/numio-pythagoras.png" alt="3-4-5 right triangle on the Numio board" caption="3-4-5" />
        <Shot src="/screenshots/numio-circle.png" alt="Circle with radius and diameter on the Numio board" caption="d = 2r" />
      </div>
    </Shell>
  );
}

export function GraphsPage({ locale }: { locale: Locale }) {
  const copy = copyFor(locale);
  return (
    <Shell locale={locale} current="/numio/graphs/">
      <div className="wrap section">
        <h1>{copy.graphs.h1}</h1>
        <p className="lead">{copy.graphs.lead}</p>
        {copy.graphs.body.map((p) => (
          <p key={p}>{p}</p>
        ))}
        <p>{copy.graphs.example}</p>
        <Shot src="/screenshots/numio-graphs.png" alt="Two linear graphs intersecting at (1, 3)" caption={copy.graphs.example} />
        <Shot src="/screenshots/numio-parabola.png" alt="Parabola f(x) = x squared minus 4" caption="f(x) = x² − 4" />
      </div>
    </Shell>
  );
}

export function ThreeDPage({ locale }: { locale: Locale }) {
  const copy = copyFor(locale);
  return (
    <Shell locale={locale} current="/numio/3d/">
      <div className="wrap section">
        <h1>{copy.threeD.h1}</h1>
        <p className="lead">{copy.threeD.lead}</p>
        {copy.threeD.body.map((p) => (
          <p key={p}>{p}</p>
        ))}
        <p>{copy.threeD.example}</p>
        <Shot src="/screenshots/numio-3d.png" alt="Box solid with volume and surface in Numio" caption={copy.threeD.example} />
      </div>
    </Shell>
  );
}

export function TeachingPage({ locale }: { locale: Locale }) {
  const copy = copyFor(locale);
  return (
    <Shell locale={locale} current="/numio/teaching/">
      <div className="wrap section">
        <h1>{copy.teaching.h1}</h1>
        <p className="lead">{copy.teaching.lead}</p>
        <div className="grid two">
          {copy.teaching.examples.map((item) => (
            <article className="card" key={item.title}>
              <h2>{item.title}</h2>
              <p>{item.body}</p>
            </article>
          ))}
        </div>
        <Shot src="/screenshots/numio-worksheet.png" alt="Worksheet imported onto the Numio board" caption={copy.teaching.examples[6]?.title ?? ""} />
      </div>
    </Shell>
  );
}

export function GuidesPage({ locale }: { locale: Locale }) {
  const copy = copyFor(locale);
  return (
    <Shell locale={locale} current="/guides/">
      <div className="wrap section">
        <h1>{copy.guides.h1}</h1>
        <p className="lead">{copy.guides.lead}</p>
        <ol className="list">
          {copy.guides.steps.map((step) => (
            <li key={step}>{step}</li>
          ))}
        </ol>
        <p>
          <a href={NUMIO_APP_PATH}>{copy.nav.open}</a>
        </p>
      </div>
    </Shell>
  );
}

export function AboutPage({ locale }: { locale: Locale }) {
  const copy = copyFor(locale);
  return (
    <Shell locale={locale} current="/about/">
      <div className="wrap section">
        <h1>{copy.about.h1}</h1>
        {copy.about.body.map((p) => (
          <p key={p}>{p}</p>
        ))}
      </div>
    </Shell>
  );
}

export function ContactPage({ locale }: { locale: Locale }) {
  const copy = copyFor(locale);
  return (
    <Shell locale={locale} current="/contact/">
      <div className="wrap section">
        <h1>{copy.contact.h1}</h1>
        {copy.contact.body.map((p) => (
          <p key={p}>{p}</p>
        ))}
        <p>
          <a href="https://viniko.dk/">viniko.dk</a>
        </p>
      </div>
    </Shell>
  );
}

export function PrivacyPage({ locale }: { locale: Locale }) {
  const copy = copyFor(locale);
  return (
    <Shell locale={locale} current="/privacy/">
      <div className="wrap section">
        <h1>{copy.privacy.h1}</h1>
        {copy.privacy.body.map((p) => (
          <p key={p}>{p}</p>
        ))}
      </div>
    </Shell>
  );
}
