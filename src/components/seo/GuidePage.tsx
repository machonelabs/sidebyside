import type { Metadata } from "next";
import Link from "next/link";
import { fill } from "@/content/site";
import { GUIDES, type Guide } from "@/content/guides";
import { FRAMES } from "@/lib/frames";
import { LAYOUTS } from "@/lib/layouts";
import { PRO_PRICE } from "@/lib/pricing";
import { JsonLd } from "./JsonLd";

const values = {
  freeLayouts: LAYOUTS.filter((l) => !l.pro).length,
  freeFrames: FRAMES.filter((f) => !f.pro).length,
  allLayouts: LAYOUTS.length,
  allFrames: FRAMES.length,
  price: PRO_PRICE,
};
const t = (s: string) => fill(s, values);
const base = () => process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000";

export function guideMetadata(g: Guide): Metadata {
  return {
    title: g.title,
    description: t(g.description),
    alternates: { canonical: `/${g.slug}` },
    openGraph: { title: g.title, description: t(g.description), url: `/${g.slug}`, type: "article", images: ["/og.jpg"] },
    twitter: { card: "summary_large_image", title: g.title, description: t(g.description), images: ["/og.jpg"] },
  };
}

/** A landing page for one search topic, with its questions marked up for search engines. */
export function GuidePage({ guide: g }: { guide: Guide }) {
  const url = `${base()}/${g.slug}`;
  const others = GUIDES.filter((x) => x.slug !== g.slug);
  return (
    <div className="page section prose">
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@graph": [
            {
              "@type": "WebPage",
              "@id": `${url}#page`,
              url,
              name: g.title,
              description: t(g.description),
              isPartOf: { "@id": `${base()}/#website` },
              about: { "@id": `${base()}/#app` },
            },
            {
              "@type": "BreadcrumbList",
              itemListElement: [
                { "@type": "ListItem", position: 1, name: "Side by Side Booth", item: `${base()}/` },
                { "@type": "ListItem", position: 2, name: g.eyebrow, item: url },
              ],
            },
            {
              "@type": "FAQPage",
              mainEntity: g.faqs.map((f) => ({ "@type": "Question", name: f.q, acceptedAnswer: { "@type": "Answer", text: t(f.a) } })),
            },
          ],
        }}
      />
      <span className="eyebrow">{g.eyebrow}</span>
      <h1>{g.h1}</h1>
      <p className="lede">{t(g.lede)}</p>
      <p>
        <Link className="btn btn-primary btn-big" href="/booth">
          {g.cta}
        </Link>
      </p>
      {g.sections.map((s) => (
        <section key={s.h}>
          <h2>{s.h}</h2>
          {s.p && <p>{t(s.p)}</p>}
          {s.list && (
            <ul>
              {s.list.map((li) => (
                <li key={li}>{t(li)}</li>
              ))}
            </ul>
          )}
        </section>
      ))}
      <h2>Questions</h2>
      {g.faqs.map((f) => (
        <details key={f.q}>
          <summary>{f.q}</summary>
          <p>{t(f.a)}</p>
        </details>
      ))}
      <p>
        <Link className="btn btn-primary" href="/booth">
          {g.cta}
        </Link>
      </p>
      <h2>More</h2>
      <ul>
        {others.map((o) => (
          <li key={o.slug}>
            <Link href={`/${o.slug}`}>{o.h1}</Link>
          </li>
        ))}
        <li>
          <Link href="/poses">Photo-booth pose ideas</Link>
        </li>
      </ul>
    </div>
  );
}
