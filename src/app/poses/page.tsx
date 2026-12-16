import type { Metadata } from "next";
import Link from "next/link";
import { PoseCardMedia } from "@/components/PoseCardMedia";
import { PoseRoulette } from "@/components/PoseRoulette";
import { isFreeGuide, POSE_GROUPS, POSE_SEQUENCES, posesInGroup } from "@/lib/poses";

export const metadata: Metadata = {
  alternates: { canonical: "/poses" },
  title: "Photo booth pose ideas, with real photos to copy",
  description: "Photo booth pose ideas for solo shots, couples, friends and long-distance strips, each with a real photo you can copy in the camera, plus four-frame stories.",
};

export default function PosesPage() {
  return (
    <div className="page section">
      <header className="section-head">
        <span className="eyebrow">Guide</span>
        <h1>Pose ideas</h1>
        <p className="muted">
          A few ideas for when you&apos;re not sure what to do in front of the camera, each with a real photo of the pose. Press <strong>Try it</strong> and the
          booth&apos;s camera opens with that photo faded over your picture: move it, resize it, then start the timer and copy it. Every pose is also in a row
          under the camera, so you can switch without leaving. The booth classics are free; the others are Pro.
        </p>
      </header>

      <nav className="pose-nav" aria-label="Pose categories">
        {POSE_GROUPS.map((g) => (
          <a key={g.id} className="btn btn-small" href={`#${g.id}`}>
            {g.name}
          </a>
        ))}
        <a className="btn btn-small" href="#stories">
          Four-frame stories
        </a>
      </nav>

      <PoseRoulette />

      {POSE_GROUPS.map((g) => (
        <section key={g.id} id={g.id} className="section" aria-labelledby={`${g.id}-title`}>
          <div className="section-head">
            <h2 id={`${g.id}-title`}>{g.name}</h2>
            <p className="muted">{g.intro}</p>
          </div>
          <div className="grid-3">
            {posesInGroup(g.id).map((p) => (
              <article key={p.id} className="pose-card">
                <PoseCardMedia poseId={p.id} />
                <h3>{p.title}</h3>
                <p>{p.how}</p>
                {p.tip && <p className="tip">{p.tip}</p>}
                <Link href={`/booth#try=${p.id}`} className="try-link" aria-label={`Try ${p.title} in the booth${isFreeGuide(p.id) ? ", free" : ", Pro"}`}>
                  Try it <span aria-hidden="true">→</span>
                  <em className={`pose-tag ${isFreeGuide(p.id) ? "free" : "pro"}`} aria-hidden="true">
                    {isFreeGuide(p.id) ? "Free" : "Pro"}
                  </em>
                </Link>
              </article>
            ))}
          </div>
        </section>
      ))}

      <section id="stories" className="section" aria-labelledby="stories-title">
        <div className="section-head">
          <h2 id="stories-title">Four-frame stories</h2>
          <p className="muted">
            Shoot these in order and the strip reads like a little comic. You can switch on these prompts in the booth&apos;s camera, and it will show you each
            pose as it counts down.
          </p>
        </div>
        <div className="grid-2">
          {POSE_SEQUENCES.map((s) => (
            <article key={s.id} className="card">
              <h3>{s.title}</h3>
              <p className="muted">{s.story}</p>
              <ol className="sequence">
                {s.frames.map((f, i) => (
                  <li key={i}>
                    <span>
                      <span className="sequence-n mono muted">{i + 1}</span>
                      {f}
                    </span>
                  </li>
                ))}
              </ol>
              <Link href={`/booth#story=${s.id}`} className="try-link" aria-label={`Try the ${s.title} story in the booth`}>
                Try this story <span aria-hidden="true">→</span>
              </Link>
            </article>
          ))}
        </div>
      </section>

      <section className="section" aria-labelledby="tips-title">
        <h2 id="tips-title">Small things that make a big difference</h2>
        <ul className="ticks">
          <li>Face a window or lamp. Soft light from the front flatters everyone.</li>
          <li>Get closer than feels normal. Booth strips love faces filling the frame.</li>
          <li>Plain, bold colours photograph better than busy patterns.</li>
          <li>Breathe out right before the shutter: shoulders drop, smiles get real.</li>
          <li>Apart mode? Agree on your four poses first, then shoot at the same moment over a call.</li>
        </ul>
        <Link href="/booth" className="btn btn-primary">
          Try them in the booth
        </Link>
      </section>
    </div>
  );
}
