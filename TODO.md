# Your to-do list for Side by Side

Work from top to bottom. Tick each box as you finish it.
Parts 1 to 3 happen on your computer, parts 4 to 6 online, and part 7 before you tell anyone about the site.

---

## Part 1: Try the app on your computer (10 minutes)

- [ ] **1.1** Open a terminal in the project folder.
- [ ] **1.2** Run `npm install` to install everything.
- [ ] **1.3** Run `npm run dev` to start the app.
- [ ] **1.4** Open <http://localhost:3000> in your browser.
- [ ] **1.5** Click **Start a strip**. The booth walks you through 5 steps: **Layout → Photos → Frame → Text → Print**.
  - The page shouldn't scroll, and there's no footer on the booth.
- [ ] **1.6** **Layout:** pick a layout and keep **Together here** selected.
- [ ] **1.7** **Photos:** click **Open camera** and try the camera screen:
  - **Timer** (Off / 3s / 5s / 10s) and **One** or **All 4** for hands-free shooting.
  - The **flash** button (top right), with the room dark. Phones with a camera light use it; laptops light up the screen.
  - The **ring light** button. Under **More options**, try Cool / Daylight / Warm and the brightness slider.
  - The **grid** and **switch camera** buttons, and the filters along the bottom.
  - The **pose guide** (dotted person): pick a pose and an outline appears to line up with.
    The 6 **Booth classics** are always free. The other poses are Pro (marked with a yellow tag): without Pro you get
    **2 free tries** of those, counted per internet connection, and the third one asks for Pro.
- [ ] **1.8** Once every square is full, click **Retake all**, confirm, and check the camera opens again with empty squares.
- [ ] **1.9** Also try **Choose from my photos** with photos you already have.
- [ ] **1.10** Leave the booth (e.g. open **Poses**), come back, and check your photos are still there.
- [ ] **1.11** **Frame:** pick a frame and a photo look. Looks marked **Pro** (Digicam, Night flash, Disposable, Film 35, Soft glow, Chrome) need Pro to download.
- [ ] **1.12** **Text:** try it out:
  - Write a caption and a second line.
  - Change the font, colour and size.
  - Pick a date style.
  - Add words to a photo, and try the bubble, tag and marker styles.
- [ ] **1.13** **Print:** click **Download PNG** and check the file opens. Then click **Print** and look at the preview. Don't print yet.
- [ ] **1.14** Pick something Pro (e.g. the **Midnight** frame) and go back to **Print**. You should see **Pro things in this strip**:
  - **Change in …** takes you back to that step.
  - **Use [free option]** swaps it straight away.
  - **Switch everything to free** appears when 2 or more things can be swapped.
- [ ] **1.15** Try the QR codes:
  - On the Print step, tick **scan-for-digital-copy QR** and download. The QR appears on the strip.
  - Click **Send to my phone** and scan the QR it shows.
- [ ] **1.16** Click the paint-palette icon at the top right and try all 4 colour themes. Panels should look frosted (glass) in every theme except **High contrast**.
- [ ] **1.17** Open **Poses** and click **Pick four more** a few times.
  - Click **Try it** under a pose. The booth's camera should open with that pose's outline (uses a free try without Pro).
  - Click **Try this story** under a four-frame story. In the camera's **More options**, **Pose ideas** should show that story.
- [ ] **1.18** Open **Gallery** and scroll to **Couples, friends and families**. Click a photo; it should open its page on Wikimedia Commons.
- [ ] **1.19** Click **Rate us** (bottom right) and check the panel opens.

### Testing Pro on your computer

Pro only comes from a real payment, on your computer too. To try Pro features, pay with a Stripe **test card** (`4242 4242 4242 4242`, any future date, any CVC) once Stripe test mode is set up (Part 5).

> On your computer the app keeps everything in memory. Shared booths and gallery strips disappear when you stop
> the app. That's normal.

## Part 2: Test "Apart" mode on your computer (5 minutes)

- [ ] **2.1** In the booth's **Layout** step, click **In different places**.
- [ ] **2.2** Choose the **Side by side** layout, go to **Photos**, and add one photo to a left square.
- [ ] **2.3** Click **Create the shared booth**.
- [ ] **2.4** You land on the **Invite** step. Click **Copy** to copy the invite link.
- [ ] **2.5** Open a **private / incognito window** and paste the link there. This window plays your friend. It should open on the invitation.
- [ ] **2.6** In the private window, go to **Photos** and add a photo to a right square.
- [ ] **2.7** Wait about 5 seconds. The photo should appear in your normal window too.
- [ ] **2.8** In your normal window, go to the **Invite** step, open **Privacy & deleting**, then **Delete this booth now**. Both windows should say the booth has closed.

## Part 3: Make your secret passwords (5 minutes)

You need 3 long random secrets. Make each one by running this in the terminal (once per secret):

```bash
openssl rand -base64 48
```

- [ ] **3.1** Make one for `LICENSE_SECRET`. It signs the Pro cookie.
- [ ] **3.2** Make one for `ADMIN_PASSWORD`. You'll use this to log into `/admin`.
- [ ] **3.3** Make one for `CRON_SECRET`. It protects the nightly clean-up job.
- [ ] **3.4** Save all three in your password manager. **Don't share them or put them in git.**

## Part 4: Put the site on Vercel (20 minutes)

> **Checked on 6 Dec 2026** (Vercel project `photobooth` in team `mhuzaifa1s-projects`, live at `mh-sidebyside.vercel.app`):
>
> | Item | Status |
> | --- | --- |
> | Latest deploy (commit 4df02a8) | ✓ Ready, no runtime errors in the last 24 h |
> | Database (Upstash) | ✓ Connected (`KV_REST_API_URL` / `KV_REST_API_TOKEN`) |
> | Stripe | ✓ Key, price ID and webhook secret set. Confirm the webhook URL with the Setup check |
> | Photo storage (Blob) | ✓ Private store connected |
> | Clerk | ✓ Keys connected with the right names (development instance) |
> | Resend | ½: `RESEND_API_KEY` set; domain `sidebysidebooth.machonelabs.com` not verified yet (4b.9) |
> | `LICENSE_SECRET`, `ADMIN_PASSWORD`, `CRON_SECRET` | ✓ Set |
> | `NEXT_PUBLIC_APP_URL` | ✓ Set to `https://sidebysidebooth.machonelabs.com` for Production. Takes effect on the next deploy |
> | `sidebysidebooth.machonelabs.com` | ✓ DNS and HTTPS working |

- [x] **4.1** Create a repository on GitHub and push this project to it.
  - The `.env.local` file is ignored by git, so your secrets stay out.
- [x] **4.2** Go to <https://vercel.com>, click **Add New → Project**, and import the repository.
- [x] **4.3** Click **Deploy**.
  - The first deploy may show errors, because storage isn't connected yet. That's expected.
- [x] **4.4** Connect photo storage: in the project, open **Storage → Create → Blob**, then **Connect** it to this project.
- [x] **4.5** Connect the database: open **Storage** (or **Marketplace**) → **Upstash → Redis**. Create a free database and **Connect** it to this project.
- [ ] **4.6** Go to **Settings → Environment Variables** and add these for **Production** and **Preview**:

  | Name | Value |
  | --- | --- |
  | `NEXT_PUBLIC_APP_URL` | Already set for Production ✓ |
  | `LICENSE_SECRET` | From step 3.1 |
  | `ADMIN_PASSWORD` | From step 3.2 |
  | `CRON_SECRET` | From step 3.3 |
  | `NEXT_PUBLIC_CONTACT_EMAIL` | The email people should write to, e.g. for removal requests |
  | `NEXT_PUBLIC_PRO_PRICE_LABEL` | The price you'll charge, e.g. `$4.99` |

- [ ] **4.7** Go to **Deployments**, click the **⋯** on the latest one, and choose **Redeploy**.
- [ ] **4.8** Open your site and repeat **Part 2** using your phone as the "friend". This checks that real storage works.
- [ ] **4.9** On your phone, add the site to your home screen:
  - **iPhone:** Share, then **Add to Home Screen**.
  - **Android:** menu, then **Install app**.

  It should open like a real app.
- [ ] **4.10** Check everything at once: open `https://sidebysidebooth.machonelabs.com/admin`, sign in, and press **Run check** under **Setup check**.
  - Every line should show a green ✓. Each line that isn't green says what to fix.
  - It checks the site address, storage, the database, Stripe (including the webhook address) and the secrets. It never shows a secret's value.

## Part 4a: Put the site on sidebysidebooth.machonelabs.com (10 minutes)

Your domain's DNS is at **Cloudflare** (the main `machonelabs.com` already points to Vercel), so the record is added there.

- [x] **4a.1** `sidebysidebooth.machonelabs.com` is added to the Vercel project (done for you).
- [x] **4a.2** In Cloudflare, open `machonelabs.com`, then **DNS → Records → Add record**:
  - **Type:** CNAME
  - **Name:** `sidebyside`
  - **Target:** `711ba1e167391f73.vercel-dns-017.com` (the value Vercel recommends; `cname.vercel-dns.com` also works)
  - **Proxy status:** turn the orange cloud **off** (grey, "DNS only"). Vercel needs to see the traffic directly to issue the HTTPS certificate.
- [x] **4a.3** Back in Vercel's **Domains** page, wait until the domain shows **Valid Configuration**. This usually takes a few minutes.
- [ ] **4a.4** `NEXT_PUBLIC_APP_URL` is already set to `https://sidebysidebooth.machonelabs.com` for Production (done for you). Once the domain works, **Redeploy**.
  - It must be redeployed: this address is built into the pages, share links, Stripe return links and the credit line on free strips.
  - For **Preview**, either leave it out or use the preview address. Otherwise preview share links point at the live site.
- [ ] **4a.5** Optional: keep only one address. In **Domains**, set the old `….vercel.app` address to **redirect** to `sidebysidebooth.machonelabs.com`.
- [ ] **4a.6** Run the **Setup check** (4.10) from `https://sidebysidebooth.machonelabs.com/admin`. **Site address** should be green.

## Part 4b: Turn on accounts and feedback emails (20 minutes)

### Accounts (Clerk): lets people keep their strips forever

- [x] **4b.1** Sign up at <https://dashboard.clerk.com> and create an application. (Done through Vercel's Clerk integration.)
  - Name it "Side by Side".
  - Turn on the sign-in methods you want: **Email** and **Google** are a good start.
- [x] **4b.2** Clerk is connected to photobooth with no prefix, so the keys are named `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY` and `CLERK_SECRET_KEY`.
- [ ] **4b.3** Redeploy.
  - A **Sign in** button now appears at the top of the site.
  - Signed-in people get **Save to my album** on the Print step.
- [ ] **4b.4** Test it:
  - Sign in, make a strip, and choose **Save to my album**.
  - Open **My album** and check it's there.
  - Delete it.
  - Pick a layout, frame and caption in the booth, then **sign out** from your profile picture. You should land on the home page; open the booth again and your choices are back (photos are cleared on purpose).
- [ ] **4b.5** Before launch, switch Clerk to a **production instance** with the domain `sidebysidebooth.machonelabs.com`.
  - Clerk lists a few CNAME records (for example `clerk.sidebyside`). Add each one in **Cloudflare** with the orange cloud **off**.
  - Put the production keys (`pk_live_…`, `sk_live_…`) in Vercel for Production and redeploy. The site already allows `clerk.sidebysidebooth.machonelabs.com`.

### Feedback emails (Resend): sends "Rate us" feedback to sales@machonelabs.com

- [ ] **4b.6** Sign up at <https://resend.com> **using sales@machonelabs.com**.
  - Until you verify a domain, Resend can only email the address you signed up with.
- [ ] **4b.7** Resend is installed on your Vercel team but **not connected to the photobooth project**. In Vercel, open the Resend integration, then **Connect Project → photobooth**, with no prefix. Check that `RESEND_API_KEY` appears in the project's environment variables, then redeploy.
- [ ] **4b.8** Test it:
  - On the site, click **★ Rate us** (bottom-right), pick some stars and send.
  - Check your inbox. Look in spam the first time.
- [ ] **4b.9** Later (recommended): in Resend, go to **Domains** and add `sidebysidebooth.machonelabs.com`.
  - Add the records Resend shows in **Cloudflare**, with the orange cloud off.
  - Then set `FEEDBACK_FROM_EMAIL` to `Side by Side <feedback@sidebysidebooth.machonelabs.com>` and redeploy.
  - This makes delivery more reliable, and lets feedback go to any address.
- [ ] Feedback is also saved even if email fails. You can read it at `/api/admin/feedback` while signed in to `/admin`.

## Part 5: Set up Stripe in test mode (20 minutes)

The full guide with pictures-in-words is in **STRIPE_SETUP.md**. The short version:

- [ ] **5.1** Create an account at <https://dashboard.stripe.com/register>.
- [ ] **5.2** Make sure the dashboard is in **Test mode** (switch at the top right).
- [ ] **5.3** Nothing to create for the price: checkout charges `NEXT_PUBLIC_PRO_PRICE_LABEL` from step 4.6.
- [ ] **5.4** Open **Developers → API keys → Create restricted key**.
  - Name: `side-by-side-web`.
  - Set **Checkout Sessions** to **Write**. Leave everything else as None.
  - Copy the key (starts with `rk_test_`).
- [ ] **5.5** Open **Developers → Webhooks → Add endpoint**.
  - URL: `https://sidebysidebooth.machonelabs.com/api/stripe/webhook`
  - Events: `checkout.session.completed`, `checkout.session.async_payment_succeeded`, `charge.refunded`
  - Save, then copy the **Signing secret** (starts with `whsec_`).
- [ ] **5.6** In Vercel, add these environment variables:

  | Name | Value |
  | --- | --- |
  | `STRIPE_SECRET_KEY` | `rk_test_...` from 5.4 |
  | `STRIPE_WEBHOOK_SECRET` | `whsec_...` from 5.5 |

- [ ] **5.7** **Redeploy** (as in step 4.7).

## Part 6: Test the payment (15 minutes)

No real money moves in test mode. Use these fake cards:

| Card number | What happens |
| --- | --- |
| `4242 4242 4242 4242` | Payment succeeds |
| `4000 0025 0000 3155` | Asks for an extra security check, then succeeds |
| `4000 0000 0000 9995` | Payment is declined |

For every card use **any future expiry date** (e.g. `12/34`), **any 3-digit CVC** and **any postcode**.

### 6A. A successful payment

- [ ] **6.1** On your site, go to **/pro** and click **Unlock Pro**.
- [ ] **6.2** On Stripe's page, enter `4242 4242 4242 4242`, any email, any future date, any CVC. Click **Pay**.
- [ ] **6.3** You should land on a **Thank you** page that shows a code like `SBS-XXXX-XXXX-XXXX`.
  - **Copy it somewhere.**
- [ ] **6.4** Go to the booth. The **Pro** badges should be gone, and Pro frames (e.g. **Midnight**) should download without asking you to pay.
- [ ] **6.5** In Stripe, go to **Developers → Webhooks → your endpoint**. The latest events should show **200** (success).

### 6B. Pro on a second device (the restore code)

- [ ] **6.6** Open your site in a **private / incognito window**, or on your phone. Pro should be **locked** here.
- [ ] **6.7** Go to **/pro**, scroll to **Already paid? Unlock this device**, paste the code, and click **Unlock this device**.
- [ ] **6.8** Pro should now be unlocked in that window too.
- [ ] **6.9** Try a wrong code, e.g. `SBS-0000-0000-0000`. You should see a friendly "couldn't find" message.

### 6C. A declined card and a cancelled checkout

- [ ] **6.10** In a new private window, go to **/pro → Unlock Pro** and pay with `4000 0000 0000 9995`. Stripe should show a decline message, and Pro stays locked.
- [ ] **6.11** Start checkout again and click the **back arrow** on Stripe's page. You should return to **/pro** with Pro still locked.

### 6D. The extra security check (3-D Secure)

- [ ] **6.12** In a new private window, pay with `4000 0025 0000 3155`.
- [ ] **6.13** A test pop-up appears. Click **Complete** (or **Authorize**). You should land on the Thank you page with a new code.

### 6E. A refund switches Pro off

- [ ] **6.14** In Stripe, go to **Payments** and open one of your test payments.
- [ ] **6.15** Click **Refund** and refund the **full amount**.
- [ ] **6.16** Wait a few seconds, then reload **/pro** in the browser that used that payment's code. Pro should be **locked** again.
  - A **partial** refund keeps Pro on. That's on purpose.

### 6F. Pro rules in shared booths

- [ ] **6.17** In a window **without** Pro, open the booth, switch to **Apart**, and pick a Pro layout (e.g. **Six pack**).
  - Click **Create the shared booth**. It should ask you to unlock Pro instead.

If any step fails, look at **Vercel → your project → Logs** and **Stripe → Developers → Webhooks → your endpoint**
for the error message.

## Part 7: Before you launch

- [ ] **7.1** **Test the gallery and moderation:**
  - Make a strip, go to **Print**, tick both boxes and click **Offer to the gallery**.
  - Go to `/admin`, log in with your `ADMIN_PASSWORD`, and **Approve** it. It should appear on **/gallery**.
  - Go to **My gallery strips** and click **Take it down**. It should disappear.
- [ ] **7.2** **Print a real strip** on 4×6 photo paper.
  - In the print window, set the scale to **100% / Actual size** and turn off headers and footers.
  - Check that the size is right.
- [ ] **7.3** **Decide your refund policy** and write it on the Terms page (`src/app/terms/page.tsx`).
- [ ] **7.4** **Have the Privacy and Terms pages checked** by someone who knows the law where you live, especially if you have users in the EU or UK.
  - Point out the pose-guide free tries: they're counted using a scrambled (hashed) version of the visitor's internet address, kept for up to a year. The privacy page already says this; ask whether that's enough where you are.
- [ ] **7.4b** **Check the new app icon** after deploying:
  - The browser tab shows the two leaning photo strips.
  - On your phone, remove the old home-screen app and add it again to get the new icon.
- [ ] **7.4c** **Check the Gallery photos:** each one under **Couples, friends and families** shows its photographer and licence. If you swap or add any, follow the steps at the bottom of `PHOTOS.md`.
- [ ] **7.5** Your domain is `sidebysidebooth.machonelabs.com` (Part 4a). If you made the Stripe webhook before moving to it, change the webhook URL in Stripe to `https://sidebysidebooth.machonelabs.com/api/stripe/webhook`. The **Setup check** shows a red ✕ until it matches.
- [ ] **7.6** **In Stripe settings:**
  - Add your logo under **Branding**.
  - Turn on receipt emails under **Customer emails**.
  - Turn on Apple Pay and Google Pay under **Payment methods**.

## Part 8: Go live with real payments

Only do this once Stripe has approved your account (it asks for your business and bank details).

- [ ] **8.1** In Stripe, switch from **Test mode** to **Live mode**.
- [ ] **8.2** Repeat steps **5.4 and 5.5** in live mode. The new values start with `rk_live_` and `whsec_`.
- [ ] **8.3** In Vercel, replace the 3 Stripe variables **for Production only** with the live values. Keep the test values for Preview.
- [ ] **8.4** Redeploy.
- [ ] **8.5** Buy Pro once with your own real card. Check you get a code, then **refund yourself** in Stripe and check Pro turns off.
- [ ] **8.6** You're live. 🎉

## Changing the website's wording

All the home page and footer text lives in one file: **`src/content/site.ts`**.

1. Open the file. The instructions are at the top.
2. Change only the text inside the quotes `"like this"`. Keep the quotes and commas.
3. Leave words in `{curly braces}` as they are. They're filled in automatically, like the price or how many frames are free.
4. Save. If `npm run dev` is running, the page updates straight away.
5. To publish the change, push it to GitHub. Vercel redeploys on its own.

Other wording:

| What | Where |
| --- | --- |
| Poses | `src/lib/poses.ts` |
| Frame names | `src/lib/frames.ts` |
| Layout names | `src/lib/layouts.ts` |
| Privacy page | `src/app/privacy/page.tsx` |
| Terms page | `src/app/terms/page.tsx` |

## Selling more Pro (your levers)

- [ ] **Monthly frame drops**
  - Each month, add 3–5 new frames in `src/lib/frames.ts` with `drop: "2027-01"` (the year and month).
  - Add a matching entry at the **top** of `src/lib/drops.ts`.
  - The home page shows them, and the booth gives them a red **New** badge.
- [ ] **Launch price** (optional)
  - Set `NEXT_PUBLIC_PRO_REGULAR_PRICE_LABEL` (e.g. `$7.99`) in Vercel. The site then shows it crossed out next to your real price.
  - **Only do this if you'll really raise the price to that amount later.** Otherwise it's misleading.
- [ ] **Credit line:** free strips print a small "made with Side by Side · sidebysidebooth.machonelabs.com" line, which also advertises you. It takes its address from `NEXT_PUBLIC_APP_URL` (Part 4a).
- [ ] **Shared booths:** if either person has Pro, both get Pro features in that booth. Mention this when you post about the app.
- [ ] **Pose guide:** everyone gets 2 free tries, then it's Pro. Show it off in a short screen recording; it sells Pro better than a description.
- [ ] **Pro looks:** Digicam, Night flash, Disposable and Film 35 are popular right now. Use them in your example strips.

## Ideas for later

- [ ] **Live pose matching:** today the pose guide shows an outline but doesn't check whether you match it. A pose-detection model running in the browser could show a "matched" tick. Ask if you want this built.
- [ ] **More friend photos in the Gallery:** few freely licensed booth strips of friend groups exist online. Your own strips (with your friends' OK) would be the best fit.

## Things to check now and then

- [ ] Visit `/admin` regularly and review new gallery strips. Unreviewed ones delete themselves after 30 days.
- [ ] If someone loses their restore code, follow **Support playbook** at the bottom of `STRIPE_SETUP.md`.
- [ ] Look at **Vercel → Logs** if anyone reports a problem.
