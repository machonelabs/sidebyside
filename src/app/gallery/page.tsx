import type { Metadata } from "next";
import Link from "next/link";
import { GalleryWall } from "@/components/GalleryWall";

export const metadata: Metadata = {
  alternates: { canonical: "/gallery" },
  title: "Gallery",
  description: "Photo strips made in the booth. Shared strips are opt-in, and the people in them can take them down anytime.",
};

export default function GalleryPage() {
  return (
    <div className="page section">
      <header className="page-head">
        <div>
          <h1>Made in the booth</h1>
          <p>Shared strips are opt-in. The people in them can take them down anytime.</p>
        </div>
        <Link className="btn btn-small" href="/gallery/mine">
          My gallery strips
        </Link>
      </header>
      <GalleryWall />
    </div>
  );
}
