import type { Metadata } from "next";
import { FeedbackForm } from "@/components/FeedbackForm";

export const metadata: Metadata = {
  alternates: { canonical: "/feedback" },
  title: "Send feedback",
  description: "Tell the people who make Side by Side Booth what you liked and what got in the way. It takes a few seconds.",
};

export default function FeedbackPage() {
  return (
    <div className="page section feedback-page">
      <span className="eyebrow">Feedback</span>
      <h1>Tell us how it went</h1>
      <p className="lede">Tap a star, pick what stood out, done. A real person reads every note and replies when it helps.</p>
      <FeedbackForm variant="page" />
    </div>
  );
}
