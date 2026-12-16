import { POSE_PHOTOS } from "@/content/posePhotos";

/** A real photo of the pose. "Try it" opens the camera with this same photo to copy. */
export function PoseCardMedia({ poseId }: { poseId: string }) {
  const photo = POSE_PHOTOS[poseId];
  if (!photo) return null;
  return (
    <div className="pose-card-figure pose-card-media">
      {/* eslint-disable-next-line @next/next/no-img-element -- static files in /public, already sized */}
      <img src={`/photos/poses/${poseId}.jpg`} alt={photo.alt} width={720} height={540} loading="lazy" decoding="async" />
    </div>
  );
}
