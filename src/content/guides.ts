/**
 * ============================================================
 *  GUIDE PAGES: landing pages written for search.
 * ============================================================
 * Each one answers what people actually type into Google
 * ("online photo booth", "long distance photo booth", "photo strip maker")
 * and sends them to the booth. Edit the wording between the quotes.
 * Words in {curly braces} are filled in automatically (see site.ts).
 */

export type Guide = {
  slug: string;
  /** <title> (" · Side by Side" is added). */
  title: string;
  description: string;
  eyebrow: string;
  h1: string;
  lede: string;
  sections: { h: string; p?: string; list?: string[] }[];
  faqs: { q: string; a: string }[];
  cta: string;
};

export const GUIDES: Guide[] = [
  {
    slug: "online-photo-booth",
    title: "Free online photo booth: photo strips in your browser",
    description:
      "A free online photo booth for your phone or laptop. Countdown, retakes, {allLayouts} layouts and {allFrames} frames, then download or print your photo strip. No app, no sign-up.",
    eyebrow: "Online photo booth",
    h1: "A free online photo booth that runs in your browser",
    lede: "Open it on your phone or laptop, squeeze in, and let the countdown take your photos. Then download the strip or print it at home. Nothing to install, no account needed.",
    sections: [
      {
        h: "How it works",
        list: [
          "Pick a layout and a frame. Classic 4-photo strips, grids, arch and circle windows, a film roll and more.",
          "Press start. A short countdown takes each photo, with pose prompts if you want ideas.",
          "Retake any photo you don't like, add a caption and the date, then download or print.",
        ],
      },
      {
        h: "Free to use",
        p: "Making, downloading and printing strips is free, with {freeLayouts} layouts and {freeFrames} frames. Pro unlocks all {allLayouts} layouts and {allFrames} frames, extra fonts and words on photos for {price}, paid once.",
      },
      {
        h: "Your photos stay on your device",
        p: "When you use it on one device, your photos are taken and turned into a strip inside your browser. They're never uploaded.",
      },
      {
        h: "Works on any phone or laptop",
        p: "It runs in Chrome, Safari, Edge and Firefox, on iPhone, Android, Mac and Windows. You can also install it like an app from your browser.",
      },
    ],
    faqs: [
      { q: "Is the online photo booth really free?", a: "Yes. You can make, download and print strips for free. Pro is an optional one-time unlock for extra layouts, frames and fonts." },
      { q: "Do I need to download an app?", a: "No. It runs in your browser. If you like, you can add it to your home screen so it opens like an app." },
      { q: "Can I use photos I already have?", a: "Yes. Tap a square and choose a photo from your device. If you pick several, they fill the squares in order." },
      { q: "Is there a watermark?", a: "Free strips have a small “made with Side by Side” line at the bottom. Pro removes it." },
    ],
    cta: "Open the photo booth",
  },
  {
    slug: "long-distance-photo-booth",
    title: "Long-distance photo booth for couples and friends",
    description:
      "Make one photo-booth strip with someone in another city. You take your half, send a private link, they add theirs, and you both get the strip. Free, in the browser.",
    eyebrow: "Long-distance photo booth",
    h1: "A photo booth for when you're far apart",
    lede: "For long-distance couples, friends and family. Each person fills their half of the strip from their own phone, and you both end up with the same strip, like you were in the booth together.",
    sections: [
      {
        h: "How it works",
        list: [
          "Start a shared booth and take your half of the photos.",
          "Send the private link by text or chat.",
          "They open it, take their half on their own phone, and the strip is ready for both of you.",
        ],
      },
      {
        h: "Private by default",
        p: "Shared photos are stored privately and can only be opened with your link. The booth closes after 24 hours and the photos are deleted. Whoever started it can delete everything sooner.",
      },
      {
        h: "Ideas for long-distance strips",
        list: [
          "An anniversary or birthday strip, captioned with the date.",
          "Matching poses: mirror each other, or finish each other's gestures.",
          "A “where we are today” strip from two cities.",
          "A strip to print and keep on the fridge, one copy each.",
        ],
      },
      {
        h: "Print one each",
        p: "Strips come out at real photo-booth size. Print two 2×6 strips on one 4×6 photo print: one for you, one to send.",
      },
    ],
    faqs: [
      { q: "Do we both need an account?", a: "No. The person who starts the booth sends a link, and the other person just opens it. Nobody needs to sign up." },
      { q: "Do we need to be online at the same time?", a: "No. You can each take your half whenever you like, as long as it's within 24 hours." },
      { q: "What happens to our photos?", a: "They're stored privately for the shared booth, only reachable with your link, and deleted after 24 hours." },
      { q: "Can more than two people join?", a: "A shared booth is made for two: you fill one half of the strip and they fill the other." },
    ],
    cta: "Start a long-distance strip",
  },
  {
    slug: "photo-strip-maker",
    title: "Photo strip maker: printable 2×6 photo-booth strips",
    description:
      "Make photo-booth strips from your camera or your own photos. {allLayouts} layouts, {allFrames} frames, captions and dates. Prints at true 2×6 size on 4×6, Letter or A4 paper.",
    eyebrow: "Photo strip maker",
    h1: "Make photo-booth strips you can actually print",
    lede: "Take new photos with the countdown or use ones you already have. Add a frame, a caption and the date, and print strips at real photo-booth size.",
    sections: [
      {
        h: "Layouts and frames",
        p: "Choose from classic 4-photo strips, grids, arch and circle windows, a film roll and a contact sheet: {allLayouts} layouts and {allFrames} frames in all, with new frames each month.",
      },
      {
        h: "Captions and dates",
        p: "Add a caption, a second line and the date in the style you like. Pro adds more fonts, text colours and words right on the photos.",
      },
      {
        h: "Printing at true size",
        list: [
          "Two 2×6 strips side by side on a 4×6 photo print, ready to cut.",
          "Or one strip at true size on Letter or A4 paper.",
          "Set your printer's scale to 100% and it comes out the right size.",
          "Add a QR code so anyone can scan the strip for the digital copy.",
        ],
      },
      {
        h: "For parties and events",
        p: "Leave a laptop or tablet open at a party and let guests make their own strips, or share the link so people who can't come can join from home.",
      },
    ],
    faqs: [
      { q: "What size is a photo-booth strip?", a: "A classic photo-booth strip is 2×6 inches. Side by Side lays two of them on one 4×6 print so you can cut them apart." },
      { q: "Can I make a strip from photos I already have?", a: "Yes. Tap any square and choose photos from your device instead of using the camera." },
      { q: "Can I print at a photo kiosk?", a: "Yes. Download the 4×6 print file and print it at any photo kiosk or online print service." },
      { q: "How do I get it on my phone?", a: "Use “Send to my phone” or scan the QR code on the print step to open the strip on your phone." },
    ],
    cta: "Make a photo strip",
  },
];

export const guideBySlug = (slug: string) => GUIDES.find((g) => g.slug === slug);
