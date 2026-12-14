import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  alternates: { canonical: "/privacy" },
  title: "Privacy & your photos",
  description: "Exactly what happens to your photos on Side by Side, in plain language.",
};

export default function PrivacyPage() {
  return (
    <div className="page section prose">
      <span className="eyebrow">Plain-language privacy</span>
      <h1>Your photos, and what we do with them</h1>
      <p className="lede">
        Short version: as little as possible. Side by Side is a tool, not a photo service. We don&apos;t look at your pictures, we don&apos;t analyse them, and
        we don&apos;t keep them.
      </p>

      <h2 id="together">Together mode (one device)</h2>
      <ul>
        <li>Your photos are taken, cropped, framed and turned into a strip entirely inside your browser.</li>
        <li>They are never uploaded to us. Close the tab and they&apos;re gone, unless you downloaded the strip.</li>
        <li>Photos are re-saved on your device before use, which strips hidden metadata such as GPS location and camera details.</li>
      </ul>

      <h2 id="apart">Apart mode (shared booths)</h2>
      <p>To let two people fill one strip from different places, each person&apos;s photos need to reach the other person. Here&apos;s how that works:</p>
      <ul>
        <li>Only photos placed in a shared booth are uploaded, and only after the booth is created.</li>
        <li>
          They are stored as <strong>private files</strong> with our storage provider (Vercel Blob). There is no public address for them. They can only be
          fetched through our app using one of the booth&apos;s two secret links.
        </li>
        <li>
          The secret part of each link sits after the <code>#</code>, which browsers never send to any server. Our servers keep only a scrambled fingerprint (a
          hash) of it, not the key itself.
        </li>
        <li>
          <strong>The booth closes 24 hours after it was created.</strong> From that moment the photos can no longer be opened by anyone. The files themselves
          are permanently erased by our nightly clean-up, and our storage provider&apos;s own auto-delete removes anything left over within a day after that.
        </li>
        <li>The person who created the booth can delete every photo in it instantly. Each person can remove their own photos at any time.</li>
        <li>
          We do not view, scan, analyse, run face recognition on, train models with, or sell your photos. The server only checks that an upload is a JPEG image
          under 3&nbsp;MB, and stores it exactly as your browser sent it.
        </li>
      </ul>

      <h2 id="copies">Digital copies and QR codes</h2>
      <ul>
        <li>
          If you choose &ldquo;Send to my phone&rdquo; or print a scan-for-copy QR, we upload the <strong>finished strip</strong> (never your separate photos)
          so the link works.
        </li>
        <li>Without an account, that copy is deleted after 24 hours. You can delete it sooner from its page.</li>
        <li>The link is long and random, and isn&apos;t listed anywhere. Anyone you give it to can see the strip.</li>
        <li>QR codes are drawn on your device; no outside QR service sees your links.</li>
      </ul>

      <h2 id="accounts">If you sign in</h2>
      <ul>
        <li>
          Sign-in is optional and handled by Clerk, our account provider. We receive your account id and the email you sign in with, and keep that email with
          our records log (see below).
        </li>
        <li>Strips you save go into your album and stay until you delete them. Deleting is permanent.</li>
        <li>Pro bought while signed in follows your account to your other devices.</li>
        <li>
          <Link href="/my-data">Your data</Link> shows what we keep for your account. Its Delete my data button removes your album, your alert devices and your
          account&apos;s link to Pro in one go. Deleting your sign-in from the account menu does the same automatically.
        </li>
      </ul>

      <h2 id="feedback">Ratings and feedback</h2>
      <ul>
        <li>
          If you send a rating or note, it&apos;s emailed to the Side by Side team and kept so we can read it, along with the email address you give us so we can
          reply. We don&apos;t add it to any mailing list.
        </li>
      </ul>

      <h2 id="usage">Anonymous usage counts</h2>
      <ul>
        <li>
          To see how the site is used, we keep simple daily totals: how many visits, which pages, how many strips were made, how they
          were saved, and which layout, frame and filter they used.
        </li>
        <li>
          Each one only adds one to a number for that day. There&apos;s no cookie, no ID, no IP address and nothing about your photos,
          so a count can&apos;t be traced back to you.
        </li>
        <li>Totals are deleted after 90 days. If your browser sends Do Not Track or Global Privacy Control, nothing is counted.</li>
      </ul>

      <h2 id="gallery">The public gallery (opt-in only)</h2>
      <ul>
        <li>Nothing is ever added to the gallery unless you ask for it.</li>
        <li>
          For a strip made Apart, <strong>both people</strong> must agree separately. If either says no, the copy is deleted.
        </li>
        <li>
          This is the one place a human sees your photo: a Side by Side moderator reviews each strip before it goes public, to keep the gallery safe. Strips not
          approved within 30 days are deleted automatically.
        </li>
        <li>
          You can take your strip down at any time from <Link href="/gallery/mine">My gallery strips</Link> or with the private take-down link you were given.
          Removal deletes it from the gallery and from storage immediately; browser caches clear within about five minutes.
        </li>
        <li>If you appear in a gallery strip and didn&apos;t agree to it, contact us and we will remove it.</li>
      </ul>

      <h2 id="payments">Payments</h2>
      <ul>
        <li>Pro is purchased through Stripe Checkout. Your card details go directly to Stripe and never touch our servers.</li>
        <li>
          We store a restore code linked to the Stripe payment so Pro can be unlocked on your devices and switched off if a payment is refunded. Stripe handles
          receipts and any email address you give them, under{" "}
          <a href="https://stripe.com/privacy" rel="noopener noreferrer" target="_blank">
            Stripe&apos;s privacy policy
          </a>
          .
        </li>
      </ul>

      <h2 id="records">Records we keep</h2>
      <ul>
        <li>
          We keep a log of important actions, such as payments and refunds, Pro being restored or shared, strips saved or deleted, booths opened or deleted,
          gallery decisions, and changes made by our admins. It helps us handle disputes, refunds and abuse.
        </li>
        <li>
          If you&apos;re signed in, each entry includes the email on your account, so we can match records to you if there&apos;s a question about a payment or
          a complaint. For payments we also record the email you gave Stripe at checkout. The log never holds photos or your name.
        </li>
        <li>
          Payment records and their log entries, including your email, are kept for 7 years, as accounting rules require, even if you delete your data or your
          account. Account and admin entries are kept for 2 years, and entries about strips and booths for 1 year. Then they&apos;re deleted automatically.
        </li>
      </ul>

      <h2 id="other">Everything else</h2>
      <ul>
        <li>Accounts are optional. No ads and no ad tracking.</li>
        <li>
          Google Analytics, only if you accept it in the cookie banner. It tells us which pages are visited and from what kind of device, so we
          can improve the site. Your IP address isn&apos;t stored, Google signals and ad personalisation are off, and your photos are never part of
          it. If you decline, it isn&apos;t loaded at all. Change your choice any time with Cookie settings at the bottom of every page.
        </li>
        <li>
          Cookies: one to remember Pro on this device, one for the moderator&apos;s sign-in, one that remembers your cookie choice and, if you accept
          analytics, Google Analytics&apos; own cookies (names starting with _ga, kept up to 14 months). Your colour theme, and a launch code from a
          link you followed (kept 30 days), are saved in your browser&apos;s local storage.
        </li>
        <li>
          To prevent abuse we count requests per network address for a short time. Addresses are stored only as a scrambled hash and expire within the hour.
        </li>
        <li>
          Without Pro you get two free pose guides. To count them we keep the same scrambled hash of your network address with a number next to it for up to a
          year. No photo, name or raw address is stored with it.
        </li>
        <li>Camera access is used only while the camera window is open, and only to take photos into your strip.</li>
      </ul>

      <p className="muted" style={{ marginTop: "2.5rem" }}>
        Questions or removal requests: contact the site owner using the details on the <Link href="/terms">terms page</Link>.
      </p>
    </div>
  );
}
