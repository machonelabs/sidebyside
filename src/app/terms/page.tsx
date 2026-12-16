import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  alternates: { canonical: "/terms" }, title: "Terms" };

const CONTACT = process.env.NEXT_PUBLIC_CONTACT_EMAIL;

export default function TermsPage() {
  return (
    <div className="page section prose">
      <span className="eyebrow">The small print</span>
      <h1>Terms of use</h1>
      <p>By using Side by Side Booth you agree to these terms. They&apos;re short, we promise.</p>

      <h2>Your photos are yours</h2>
      <p>
        You keep all rights to photos you take or upload. You give us only the limited permission needed to store
        and pass a shared booth&apos;s photos to the other person in it for up to 24 hours. If you offer a strip to the
        gallery, you also allow us to display it there until you take it down.
      </p>

      <h2>Be kind</h2>
      <ul>
        <li>Only upload photos you have the right to use, of people who are happy to be in them.</li>
        <li>No nudity, sexual content, violence, hate, harassment, or anything illegal, and nothing involving minors that isn&apos;t completely innocent.</li>
        <li>Don&apos;t share someone else&apos;s private booth link without their permission.</li>
      </ul>
      <p>We may remove gallery content and block abuse at our discretion.</p>

      <h2>Pro</h2>
      <p>
        Pro is a one-time purchase that unlocks extra layouts and frames in any browser where you sign in or enter your restore code. Keep your code
        safe. If you lose it, we can find it again from your Stripe receipt.
      </p>
      <p>
        <strong>All sales are final. We don&apos;t offer refunds</strong>, including for change of mind or unused features, except where the law
        says we must. If a payment is reversed, for example through a chargeback, Pro is switched off.
      </p>

      <h2>No warranty</h2>
      <p>
        Side by Side Booth is provided as is. Download any strip you care about: shared booths are deleted after 24 hours and
        cannot be recovered.
      </p>

      <h2>Contact</h2>
      <p>
        {CONTACT ? (
          <>
            Questions, help with Pro or removal requests: <a href={`mailto:${CONTACT}`}>{CONTACT}</a>.
          </>
        ) : (
          <>Contact details will be added here by the site owner.</>
        )}{" "}
        See also our <Link href="/privacy">privacy note</Link>.
      </p>
    </div>
  );
}
