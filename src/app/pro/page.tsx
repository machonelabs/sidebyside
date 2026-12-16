import type { Metadata } from "next";
import { FrameSwatch } from "@/components/booth/FramePanel";
import { LayoutThumb } from "@/components/booth/LayoutPicker";
import { Icon } from "@/components/Icon";
import { PlanTable } from "@/components/PlanTable";
import { PriceTag } from "@/components/PriceTag";
import { ProCompare } from "@/components/ProCompare";
import { ProGate } from "@/components/ProUnlocked";
import { BuyButton, MyCode, RestoreForm } from "@/components/ProPanel";
import { isNewFrame } from "@/lib/drops";
import { FILTERS } from "@/lib/filters";
import { FRAMES } from "@/lib/frames";
import { LAYOUTS } from "@/lib/layouts";
import { isFreeGuide, POSES } from "@/lib/poses";
import { FREE_ALBUM_STRIPS, PRO_PRICE } from "@/lib/pricing";
import { TEXT_FONTS } from "@/lib/text";

export const metadata: Metadata = {
  alternates: { canonical: "/pro" },
  title: "Pro unlock",
  description: `Every layout, frame and font for ${PRO_PRICE}, paid once. No subscription, nothing renews.`,
};

const CONTACT = process.env.NEXT_PUBLIC_CONTACT_EMAIL;
const proLayouts = LAYOUTS.filter((l) => l.pro);
const proFrames = [...FRAMES.filter((f) => f.pro)].sort((a, b) => Number(isNewFrame(b)) - Number(isNewFrame(a)));

const BENEFITS: { icon: Parameters<typeof Icon>[0]["name"]; title: string; body: string }[] = [
  { icon: "grid", title: `All ${LAYOUTS.length} layouts`, body: "Strips, grids, panoramas and more, for two people or a whole group." },
  { icon: "image", title: `All ${FRAMES.length} frames`, body: "Plus every new frame we add each month, at no extra cost." },
  { icon: "check", title: "No “made with” line", body: "Nothing printed along the bottom. Your strips are just yours." },
  {
    icon: "bookmark",
    title: "Unlimited album",
    body: `Keep every strip you save, not just ${FREE_ALBUM_STRIPS}. They stay in My album until you delete them.`,
  },
  { icon: "ring", title: `${FILTERS.filter((f) => f.pro).length} trend filters`, body: "Digicam, disposable, night flash, film and more." },
  { icon: "star", title: `${TEXT_FONTS.filter((f) => f.pro).length} more fonts`, body: "Plus text colours, and words right on your photos." },
  {
    icon: "poses",
    title: `${POSES.filter((p) => !isFreeGuide(p.id)).length} pose guides`,
    body: "The pose photo sits faded over your camera, so you can copy it exactly.",
  },
  { icon: "users", title: "Pro for your person too", body: "Make a strip together and one other person gets Pro on their account, free." },
];

const FAQ: { q: string; a: React.ReactNode }[] = [
  {
    q: "Is it really a one-time payment?",
    a: `Yes. You pay ${PRO_PRICE} once. There's no subscription, no free trial that turns into a charge, and nothing ever renews.`,
  },
  {
    q: "Can I get a refund?",
    a: (
      <>
        No. Pro is a digital unlock that works the moment you pay, so all sales are final and we don&apos;t offer refunds. Everything except Pro is free, so try
        the booth first.
        {CONTACT ? (
          <>
            {" "}
            If something isn&apos;t working, email <a href={`mailto:${CONTACT}`}>{CONTACT}</a> and we&apos;ll help.
          </>
        ) : (
          " If something isn't working, tell us with the feedback button and we'll help."
        )}
      </>
    ),
  },
  {
    q: "Do I need an account?",
    a: "Yes. Pro belongs to your account and its email, so it's yours on every device you sign in on. You'll be asked to sign in before checkout. We also email you a restore code as a backup.",
  },
  { q: "Will new frames cost extra?", a: "No. New frames arrive every month, and Pro includes all of them." },
  {
    q: "How many strips can I keep?",
    a: `Signed in for free, your album keeps ${FREE_ALBUM_STRIPS} strips; after that, new ones last 24 hours. With Pro there's no limit, and strips stay until you delete them.`,
  },
  {
    q: "Does the person I make strips with have to pay?",
    a: "No. When you make a strip together, one other person gets Pro on their account too, for good.",
  },
  { q: "Is checkout safe?", a: "Yes. Payment runs on Stripe. We never see or store your card details." },
];

export default function ProPage() {
  return (
    <ProGate>
      <div className="page section pro-page">
        <section className="pro-hero" aria-labelledby="pro-title">
          <div className="pro-hero-copy">
            <p className="pro-once-badge">One-time purchase</p>
            <h1 id="pro-title">Pay once. Keep Pro for good.</h1>
            <p className="lede">Every layout, frame, filter and font, an album with no limit, and nothing printed on your strips.</p>
            <div className="pro-buy">
              <PriceTag size="lg" />
              <BuyButton />
            </div>
            <ul className="pro-trust">
              <li>
                <Icon name="check" size={18} /> One payment, never renews
              </li>
              <li>
                <Icon name="phone" size={18} /> Works on all your devices
              </li>
              <li>
                <Icon name="lock" size={18} /> Secure checkout by Stripe
              </li>
            </ul>
            <p className="pro-final-sale">All sales are final. We don&apos;t offer refunds.</p>
          </div>
          <ProCompare />
        </section>

        <section className="pro-group" aria-labelledby="pro-get">
          <header className="pro-group-head">
            <h2 id="pro-get">What you get</h2>
            <p>Everything in the booth, with nothing held back.</p>
          </header>
          <ul className="pro-benefits">
            {BENEFITS.map((b) => (
              <li key={b.title}>
                <span className="pro-benefit-icon">
                  <Icon name={b.icon} size={22} />
                </span>
                <strong>{b.title}</strong>
                <span>{b.body}</span>
              </li>
            ))}
          </ul>
          <h3 className="pro-peek-title">The Pro layouts and frames</h3>
          <div className="pro-peek" role="list">
            {proLayouts.map((l) => (
              <div key={l.id} className="pro-peek-item" role="listitem">
                <LayoutThumb layout={l} height={64} maxWidth={72} />
                <span>{l.name}</span>
              </div>
            ))}
            {proFrames.map((f) => (
              <div key={f.id} className="pro-peek-item" role="listitem">
                <FrameSwatch frame={f} />
                <span>
                  {f.name}
                  {isNewFrame(f) && <span className="new-tag"> (New)</span>}
                </span>
              </div>
            ))}
          </div>
        </section>

        <section className="pro-group" aria-labelledby="compare-plans">
          <header className="pro-group-head">
            <h2 id="compare-plans">Free and Pro, side by side</h2>
            <p>The booth is free to use. Pro adds the extras.</p>
          </header>
          <PlanTable />
        </section>

        <section className="pro-group" aria-labelledby="pro-faq">
          <header className="pro-group-head">
            <h2 id="pro-faq">Before you buy</h2>
          </header>
          <div className="pro-faq">
            {FAQ.map((f) => (
              <details key={f.q}>
                <summary>{f.q}</summary>
                <p>{f.a}</p>
              </details>
            ))}
          </div>
        </section>

        <section className="pro-closing" aria-labelledby="pro-final-title">
          <div className="pro-closing-buy">
            <h2 id="pro-final-title">Everything, for {PRO_PRICE}. Once.</h2>
            <p>No subscription and nothing to renew. Pro is yours on every device.</p>
            <BuyButton />
            <p className="pro-final-sale">All sales are final. We don&apos;t offer refunds.</p>
          </div>
          <div id="restore" className="pro-closing-restore" style={{ scrollMarginTop: "6rem" }}>
            <h2 id="restore-title">Already bought Pro?</h2>
            <p>
              Sign in with the email you bought Pro with and it&apos;s there automatically. If it isn&apos;t, enter the restore code from your Pro email
              as a backup.
            </p>
            <RestoreForm />
          </div>
        </section>

        <MyCode />
      </div>
    </ProGate>
  );
}
