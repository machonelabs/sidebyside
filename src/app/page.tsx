import type { Metadata } from "next";
import Link from "next/link";
import { JsonLd } from "@/components/seo/JsonLd";
import { GUIDES } from "@/content/guides";
import { FrameSwatch } from "@/components/booth/FramePanel";
import { Photo } from "@/components/Photo";
import { PlanTable } from "@/components/PlanTable";
import { PrintedStrip } from "@/components/PrintedStrip";
import { PriceTag } from "@/components/PriceTag";
import { fill, site } from "@/content/site";
import { CURRENT_DROP, framesInDrop } from "@/lib/drops";
import { FRAMES } from "@/lib/frames";
import { LAYOUTS } from "@/lib/layouts";
import { POSES } from "@/lib/poses";
import { FREE_ALBUM_STRIPS, PRO_PRICE } from "@/lib/pricing";

// All the words on this page live in src/content/site.ts; photos in src/content/photos.ts.
const copy = site.home;
const values = {
  freeLayouts: LAYOUTS.filter((l) => !l.pro).length,
  freeFrames: FRAMES.filter((f) => !f.pro).length,
  allLayouts: LAYOUTS.length,
  allFrames: FRAMES.length,
  poseCount: POSES.length,
  price: PRO_PRICE,
  albumStrips: FREE_ALBUM_STRIPS,
};
const t = (s: string) => fill(s, values);

export const metadata: Metadata = { alternates: { canonical: "/" } };

const base = process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000";
const structuredData = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "Organization",
      "@id": "https://machonelabs.com/#organization",
      name: "Mach One Labs",
      url: "https://machonelabs.com",
    },
    {
      "@type": "WebSite",
      "@id": `${base}/#website`,
      url: `${base}/`,
      name: "Side by Side Booth",
      alternateName: ["Side by Side Photobooth", "Side by Side photo booth", "Side by Side", "SidebySide", "sidebysidebooth.machonelabs.com", "sidebyside.machonelabs.com"],
      publisher: { "@id": "https://machonelabs.com/#organization" },
    },
    {
      "@type": "WebApplication",
      "@id": `${base}/#app`,
      name: "Side by Side Booth",
      alternateName: ["Side by Side Photobooth", "Side by Side photo booth", "Side by Side"],
      url: `${base}/`,
      description: site.description,
      applicationCategory: "MultimediaApplication",
      applicationSubCategory: "Online photo booth",
      operatingSystem: "Any (runs in a web browser)",
      browserRequirements: "Requires a camera for taking photos; works in Chrome, Safari, Edge and Firefox.",
      isAccessibleForFree: true,
      offers: { "@type": "Offer", price: "0", priceCurrency: "USD" },
      featureList: [
        "Photo-booth countdown with retakes",
        "Shared booths for two people in different places",
        `${LAYOUTS.length} layouts and ${FRAMES.length} frames`,
        "Captions and dates",
        "Print at true 2×6 size on 4×6, Letter or A4",
        "Installable as an app (PWA)",
      ],
      image: `${base}/og.jpg`,
      creator: { "@id": "https://machonelabs.com/#organization" },
    },
    {
      "@type": "FAQPage",
      mainEntity: copy.faq.items.map((f) => ({ "@type": "Question", name: f.q, acceptedAnswer: { "@type": "Answer", text: t(f.a) } })),
    },
  ],
};

export default function Home() {
  const drop = framesInDrop(CURRENT_DROP.id);

  return (
    <>
      <JsonLd data={structuredData} />
      {/* Intro */}
      <section className="page hero" aria-labelledby="hero-title">
        <div>
          <p className="eyebrow">Side by Side Booth · online photobooth</p>
          <h1 id="hero-title">{copy.hero.title}</h1>
          <p className="lede">{t(copy.hero.lede)}</p>
          <div className="btn-row">
            <Link className="btn btn-primary btn-big" href="/booth">
              {copy.hero.primaryButton}
            </Link>
            <a className="btn btn-big" href="#how">
              {copy.hero.secondaryButton}
            </a>
          </div>
          <p className="reassure">{copy.hero.reassure}</p>
        </div>
        <div className="hero-art">
          <PrintedStrip />
        </div>
      </section>

      {/* Two ways to use it */}
      <section id="how" className="page block" aria-labelledby="how-title">
        <div className="block-head">
          <h2 id="how-title">{copy.how.title}</h2>
          <p>{copy.how.intro}</p>
        </div>
        {(["together", "apart"] as const).map((key, i) => {
          const m = copy.modes[key];
          return (
            <div key={key} className={`feature-row${i % 2 ? " reverse" : ""}`}>
              <Photo name={key} ratio="3 / 2" />
              <div>
                <h3>{m.title}</h3>
                <p className="muted">{m.text}</p>
                <ol className="mini-steps">
                  {m.steps.map((s) => (
                    <li key={s}>{s}</li>
                  ))}
                </ol>
              </div>
            </div>
          );
        })}
      </section>

      {/* Printing: full-width band */}
      <section className="band" aria-labelledby="print-title">
        <div className="page feature-row">
          <Photo name="strips" ratio="4 / 3" />
          <div>
            <h2 id="print-title">{copy.print.title}</h2>
            <p className="lede">{copy.print.text}</p>
            <ul className="ticks">
              {copy.print.points.map((x) => (
                <li key={x}>{x}</li>
              ))}
            </ul>
            <Link className="btn" href="/booth">
              {copy.print.button}
            </Link>
          </div>
        </div>
      </section>

      {/* Comparison: heading on the left, table on the right */}
      <section className="page block split" aria-labelledby="compare-title">
        <div className="block-head">
          <h2 id="compare-title">{copy.compare.title}</h2>
          <p>{copy.compare.intro}</p>
        </div>
        <div className="compare-wrap">
          <table className="compare">
            <caption>{copy.compare.footnote}</caption>
            <thead>
              <tr>
                <th scope="col">
                  <span className="visually-hidden">Feature</span>
                </th>
                <th scope="col">{copy.compare.themLabel}</th>
                <th scope="col">{copy.compare.usLabel}</th>
              </tr>
            </thead>
            <tbody>
              {copy.compare.rows.map((r) => (
                <tr key={r.label}>
                  <th scope="row">{r.label}</th>
                  <td className="them" data-label={copy.compare.themLabel}>
                    {t(r.them)}
                  </td>
                  <td className="us" data-label={copy.compare.usLabel}>
                    {t(r.us)}
                  </td>
                </tr>
              ))}
              <tr>
                <th scope="row">{copy.compare.honest.label}</th>
                <td className="them" data-label={copy.compare.themLabel}>
                  {copy.compare.honest.them}
                </td>
                <td className="us" data-label={copy.compare.usLabel}>
                  {copy.compare.honest.us}
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>

      {/* Privacy: a soft panel */}
      <section className="page block" aria-labelledby="privacy-title">
        <div className="soft-panel">
          <div className="block-head">
            <h2 id="privacy-title">{copy.privacy.title}</h2>
            <p>{copy.privacy.intro}</p>
          </div>
          <dl className="facts">
            {copy.privacy.facts.map((f) => (
              <div key={f.t}>
                <dt>{f.t}</dt>
                <dd>{f.d}</dd>
              </div>
            ))}
          </dl>
          <p style={{ margin: "1.5rem 0 0" }}>
            <Link href="/privacy">{copy.privacy.link}</Link>
          </p>
        </div>
      </section>

      {/* Pricing, with this month's frames */}
      <section className="page block" aria-labelledby="price-title">
        <div className="block-head">
          <h2 id="price-title">{copy.pricing.title}</h2>
        </div>
        <div className="plans">
          <div className="card glass">
            <h3>{copy.pricing.free.name}</h3>
            <span className="price">{copy.pricing.free.price}</span>
            <p className="muted">{copy.pricing.free.blurb}</p>
            <Link className="btn" href="/booth">
              {copy.pricing.free.button}
            </Link>
          </div>
          <div className="plan-pro glass">
            <h3>{copy.pricing.pro.name}</h3>
            <PriceTag />
            <p className="muted">{copy.pricing.pro.blurb}</p>
            <ul className="ticks">
              {copy.pricing.pro.points.map((x) => (
                <li key={x}>{t(x)}</li>
              ))}
            </ul>
            <Link className="btn btn-primary" href="/pro">
              {copy.pricing.pro.button}
            </Link>
          </div>
        </div>
        {drop.length > 0 && (
          <div className="drop glass">
            <div>
              <h3>{copy.drop.title}</h3>
              <p className="muted">{CURRENT_DROP.blurb}</p>
            </div>
            <ul>
              {drop.map((f) => (
                <li key={f.id}>
                  <FrameSwatch frame={f} />
                  <span>{f.name}</span>
                  <span className={`badge ${f.pro ? "badge-pro" : ""}`}>{f.pro ? "Pro" : "Free"}</span>
                </li>
              ))}
            </ul>
          </div>
        )}
        <PlanTable />
      </section>

      {/* Poses */}
      <section className="page block" aria-labelledby="poses-title">
        <div className="feature-row">
          <Photo name="party" ratio="3 / 2" />
          <div>
            <h2 id="poses-title">{copy.poses.title}</h2>
            <p className="lede">{t(copy.poses.text)}</p>
            <Link className="btn" href="/poses">
              {copy.poses.button}
            </Link>
          </div>
        </div>
      </section>

      {/* Guides for the main ways people search for this */}
      <section className="page block" aria-labelledby="guides-title">
        <div className="block-head">
          <h2 id="guides-title">Guides</h2>
        </div>
        <ul className="guide-links">
          {GUIDES.map((g) => (
            <li key={g.slug}>
              <Link href={`/${g.slug}`}>{g.h1}</Link>
            </li>
          ))}
        </ul>
      </section>

      {/* Questions: heading on the left, answers on the right */}
      <section className="page block split faq" aria-labelledby="faq-title">
        <div className="block-head">
          <h2 id="faq-title">{copy.faq.title}</h2>
        </div>
        <div>
          {copy.faq.items.map((item) => (
            <details key={item.q}>
              <summary>{item.q}</summary>
              <p>{t(item.a)}</p>
            </details>
          ))}
        </div>
      </section>
    </>
  );
}
