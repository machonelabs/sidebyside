import type { Metadata } from "next";
import { BoothApp } from "@/components/booth/BoothApp";

export const metadata: Metadata = {
  alternates: { canonical: "/booth" },
  title: "The booth",
  description: "Choose a layout and frame, take or upload photos, then download or print your strip.",
};

export default function BoothPage() {
  return <BoothApp />;
}
