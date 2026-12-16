/**
 * ============================================================
 *  SITE WORDING: edit the website's text here.
 * ============================================================
 *
 * How to edit:
 *  - Change only the text between the quotes "like this".
 *  - Keep the quotes, commas and brackets exactly as they are.
 *  - Words in {curly braces} are filled in automatically:
 *      {freeLayouts} {freeFrames} {allLayouts} {allFrames} {poseCount} {price}
 *  - After editing, save. On Vercel, push to deploy.
 *
 * Photos are listed in src/content/photos.ts (see PHOTOS.md).
 * Other text: poses (src/lib/poses.ts), frames (src/lib/frames.ts),
 * layouts (src/lib/layouts.ts), monthly drops (src/lib/drops.ts),
 * privacy (src/app/privacy/page.tsx), terms (src/app/terms/page.tsx).
 */

export const site = {
  name: "Side by Side Booth",
  tagline: "A photo booth that works from anywhere.",
  description:
    "Free online photo booth: make photo-booth strips on your phone or laptop, together or with someone far away. Download them or print at true 2×6 size. No app, no account needed.",

  home: {
    hero: {
      title: "A photo booth that works from anywhere",
      lede: "Take a strip of photos on your phone or laptop. Do it together, or send a link so someone far away can add their half. Then download it or print it at home.",
      primaryButton: "Start a strip",
      secondaryButton: "How it works",
      reassure: "Free to use. No account needed. Your photos stay on your device.",
    },

    how: {
      title: "Two ways to use it",
      intro: "Make a strip with whoever's next to you, or with someone in another city.",
    },

    modes: {
      together: {
        title: "In the same room",
        text: "Everyone squeezes in front of one phone or laptop, like a real booth.",
        steps: ["Pick a layout and a frame", "A short countdown takes each photo", "Retake any you don't like, then keep the strip"],
      },
      apart: {
        title: "In different places",
        text: "Each person fills their own half of the strip, on their own phone.",
        steps: ["Take your half of the photos", "Send the private link", "They add theirs, and you both get the strip"],
      },
    },

    print: {
      title: "Made to be printed",
      text: "Strips are sized like real booth prints, so they come out right on paper you already have.",
      points: [
        "Two 2×6 strips on one 4×6 photo print: one for you, one for them",
        "Or print at true size on Letter or A4 paper",
        "Add a QR code so anyone can scan it for the digital copy",
      ],
      button: "Make one",
    },

    compare: {
      title: "How it compares with a booth at the mall",
      intro: "A real photo booth is great. This is for the times you can't get to one, or can't get there together.",
      themLabel: "Photo booth",
      usLabel: "Side by Side Booth",
      rows: [
        {
          label: "Cost",
          them: "Paid per strip. Renting one for a party usually costs $250–$550.",
          themMark: "no",
          us: "Free. Pro is {price}, one time.",
          usMark: "yes",
        },
        { label: "Where", them: "Wherever the machine is", themMark: "no", us: "On any phone or laptop", usMark: "yes" },
        { label: "Far apart", them: "Everyone has to be there", themMark: "no", us: "Each person adds their own half", usMark: "yes" },
        { label: "Retakes", them: "No retakes", themMark: "no", us: "Retake any photo", usMark: "yes" },
        { label: "Copies", them: "One or two prints", themMark: "meh", us: "Download and print as many as you like", usMark: "yes" },
        { label: "Digital copy", them: "Sometimes, by QR code", themMark: "meh", us: "Always, at full quality", usMark: "yes" },
      ] as { label: string; them: string; themMark: "yes" | "no" | "meh"; us: string; usMark: "yes" | "no" | "meh" }[],
      honest: {
        label: "Instant print",
        them: "Yes, and that's the best part",
        us: "Print at home or at a photo kiosk",
      },
      footnote: "Rental prices from Bark's 2025 photo booth cost guide and Thumbtack listings.",
    },

    privacy: {
      title: "What happens to your photos",
      intro: "Here's exactly where your photos go, and when they're deleted.",
      facts: [
        { t: "On one device", d: "Photos are made and finished in your browser. They're never uploaded." },
        {
          t: "With someone far away",
          d: "Photos are stored privately so the other person can see them, and deleted after 24 hours. You can delete them sooner.",
        },
        { t: "Sent to your phone", d: "Only the finished strip is uploaded. Without an account it's deleted after 24 hours." },
        { t: "If you sign in", d: "Strips you save stay in your album until you delete them." },
        { t: "The public gallery", d: "Nothing is shared unless everyone in the strip agrees, and you can take it down at any time." },
        { t: "Payments", d: "Handled by Stripe. We never see your card details." },
      ],
      link: "Read the privacy page",
    },

    drop: {
      title: "New frames this month",
      button: "Try them",
    },

    pricing: {
      title: "Pricing",
      free: {
        name: "Free",
        price: "$0",
        blurb: "Everything you need to make and print a strip.",
        button: "Start a strip",
      },
      pro: {
        name: "Pro",
        blurb: "Every layout, frame and font. Pay once and keep it on all your devices.",
        points: [
          "No “made with Side by Side Booth” line on your strips",
          "All {allLayouts} layouts and {allFrames} frames, plus new frames each month",
          "More fonts, text colours, and words on photos",
          "Keep every strip in your album, not just {albumStrips}",
          "Share it: one person you make a strip with gets Pro too",
        ],
        button: "Get Pro",
      },
      tableTitle: "Free and Pro compared",
      rows: [
        { feature: "Together and apart", free: "✓", pro: "✓" },
        { feature: "Camera with countdown and pose prompts", free: "✓", pro: "✓" },
        { feature: "Full-quality download and printing", free: "✓", pro: "✓" },
        { feature: "Layouts", free: "{freeLayouts}", pro: "{allLayouts}" },
        { feature: "Frames", free: "{freeFrames}", pro: "{allFrames}, plus new ones monthly" },
        { feature: "Caption, second line and date", free: "✓", pro: "✓" },
        { feature: "More fonts and text colours", free: "–", pro: "✓" },
        { feature: "Words on photos", free: "–", pro: "✓" },
        { feature: "Strips kept in your album", free: "{albumStrips}", pro: "Unlimited" },
        { feature: "“Made with” line on strips", free: "Yes", pro: "No" },
      ],
    },

    poses: {
      title: "Not sure how to pose?",
      text: "There's a short guide with {poseCount} ideas for one person, couples, groups and long-distance strips.",
      button: "See pose ideas",
    },

    faq: {
      title: "Questions",
      items: [
        {
          q: "Do I need an account?",
          a: "Not to make strips together on one device: you can take, download and print them without one. Sign in to make a strip with someone far away (your first one is free), to keep strips online, or to buy Pro.",
        },
        {
          q: "Can I use photos I already have?",
          a: "Yes. Tap a square and choose “Choose from my photos”. If you pick several, they fill the squares in order.",
        },
        { q: "Is Pro a subscription?", a: "No. You pay once and keep it. A restore code unlocks it on your other devices." },
        {
          q: "Can I install it like an app?",
          a: "Yes. On iPhone, tap Share, then “Add to Home Screen”. On Android or desktop Chrome, use the install option in the browser menu.",
        },
        {
          q: "How do I print it?",
          a: "On the Print step, press Print. You can print two strips on 4×6 photo paper and cut them apart, or print on Letter or A4. Set the printer scale to 100%.",
        },
        {
          q: "What happens to photos when we're in different places?",
          a: "They're stored privately, only reachable with your link, and deleted after 24 hours. Whoever started the booth can delete them sooner.",
        },
      ],
    },
  },

  footer: {
    blurb: "A photo booth that runs in your browser. Your photos stay on your device unless you choose to share them.",
    makeHeading: "Make",
    smallPrintHeading: "About",
  },
};

/** Replaces {placeholders} with real values. */
export function fill(text: string, values: Record<string, string | number>): string {
  return text.replace(/\{(\w+)\}/g, (match, key: string) => (key in values ? String(values[key]) : match));
}
