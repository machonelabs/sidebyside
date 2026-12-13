import { guideBySlug } from "@/content/guides";
import { GuidePage, guideMetadata } from "@/components/seo/GuidePage";

const guide = guideBySlug("long-distance-photo-booth")!;
export const metadata = guideMetadata(guide);

export default function Page() {
  return <GuidePage guide={guide} />;
}
