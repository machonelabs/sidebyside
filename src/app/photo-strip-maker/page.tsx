import { guideBySlug } from "@/content/guides";
import { GuidePage, guideMetadata } from "@/components/seo/GuidePage";

const guide = guideBySlug("photo-strip-maker")!;
export const metadata = guideMetadata(guide);

export default function Page() {
  return <GuidePage guide={guide} />;
}
