import Link from "next/link";
import { CookieSettings } from "./Analytics";
import { photos, type SitePhoto } from "@/content/photos";
import { site } from "@/content/site";
import { InstallQr } from "./InstallQr";
import { LogoMark } from "./Logo";

export function SiteFooter() {
  const credited = (Object.values(photos) as SitePhoto[]).filter((p) => p.credit);
  return (
    <footer className="site-footer">
      <div className="page">
        <div>
          <p className="logo">
            <LogoMark size={20} /> Side by Side Booth
          </p>
          <p>{site.footer.blurb}</p>
          {credited.length > 0 && (
            <p className="photo-credits">
              Photos by{" "}
              {credited.map((p, i) => (
                <span key={p.file}>
                  {i > 0 && ", "}
                  {p.creditUrl ? <a href={p.creditUrl}>{p.credit}</a> : p.credit}
                </span>
              ))}
              {" "}on <a href="https://unsplash.com">Unsplash</a>.
            </p>
          )}
        </div>
        <div>
          <p className="eyebrow">{site.footer.makeHeading}</p>
          <ul>
            <li>
              <Link href="/booth">Open the booth</Link>
            </li>
            <li>
              <Link href="/online-photo-booth">Online photo booth</Link>
            </li>
            <li>
              <Link href="/long-distance-photo-booth">Long-distance photo booth</Link>
            </li>
            <li>
              <Link href="/photo-strip-maker">Photo strip maker</Link>
            </li>
            <li>
              <Link href="/poses">Pose ideas</Link>
            </li>
            <li>
              <Link href="/gallery">Gallery</Link>
            </li>
            <li>
              <Link href="/pro">Pro</Link>
            </li>
            <li>
              <Link href="/album">My album</Link>
            </li>
          </ul>
        </div>
        <div>
          <p className="eyebrow">{site.footer.smallPrintHeading}</p>
          <ul>
            <li>
              <Link href="/privacy">Privacy</Link>
            </li>
            <li>
              <Link href="/terms">Terms</Link>
            </li>
            <CookieSettings />
            <li>
              <Link href="/feedback">Send feedback</Link>
            </li>
            <li>
              <Link href="/gallery/mine">My gallery strips</Link>
            </li>
          </ul>
        </div>
        <InstallQr />
      </div>
    </footer>
  );
}
