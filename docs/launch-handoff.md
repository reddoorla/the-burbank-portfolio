# The Burbank Portfolio: launch handoff

For the operator. Everything below came up while rebuilding theburbankportfolio.com from its Blux site. Each item is for the client, the operator or Worthe IT to answer. Nothing here was "fixed" in the rebuild: the site carries the live copy as written (AUTONOMY stop 6). The questions for the client go through Tim; no agent contacts Worthe.

Preview: https://the-burbank-portfolio.netlify.app (production deploy of `main`). Prismic repository: `the-burbank-portfolio`.

## What an editor gets in Prismic

Each of the six pages is the live page's own markup and stylesheet, frozen, with its words and pictures filled from a **`frozen_page` document** (operator, 12-14, home base `decisions/2026-12-14-2209-p1-145-switch-to-frozen-page.md`). The documents are `home` (for `/`), `properties`, `amenities`, `burbank`, `3800-alameda` and `central-park`. Each entry in a document's "slots" list is one piece of text or one image, keyed by where it sits (`s2.t3`, `h.i5`). An editor changes text and swaps images. Bands cannot be added, removed or reordered.

- **The header and footer belong to each page.** The `h.*` slots of each document are that page's own nav and footer. Changing the leasing phone number means changing it in all six documents.
- **The two building pages have their own documents and templates**, `3800-alameda` and `central-park`. Live builds them from one design, but their footers already differ (Central Park writes its phone numbers and email addresses differently), so each is frozen as served.
- **Text is plain.** Bold, italics, links and lists typed into a slot are not shown, and a second paragraph joins the first.
- **Images:** the alt text is the image field's own, and Prismic falls back to the media library's alt when it is empty. Decorative images (rules, arrows, the splash's play icon, icons beside their own labels) are always silent, whatever their alt says.
- **The splash logo has three cuts**, as on live: the desktop logo (`s0.i0`), a wide one for widths under 700px (`x.logo_700`) and a stacked one under 500px (`x.logo_500`). A new logo needs all three replaced.
- **The splash videos** are three slots on `home`: the background loop, the film and the film's mobile cut. A replacement must be an mp4 uploaded to the media library.
- **Not editable in Prismic:** the email addresses and the numbers the phone links dial (the slots change only what is shown; see question 1), and every link target. Each is a code edit in `src/lib/frozen-page/frozen/<page>.html`.
- A Prismic publish rebuilds the site through the Netlify build hook ("Prismic publish"). The change is live a few minutes later.

## Questions for the client

1. **Todd Doney's phone number disagrees with itself.** On five pages the footer shows `213.613.3330` but the link dials `213.593.1360`. On `/central-park` it shows and dials `213-613-3330`. The rebuild carries each as it is. Which is right? The same mismatch is on the Tower's site.
2. **3,100,000 or 3,200,000 SF?** The splash says "13 Buildings / 3,200,000 SF / Endless Possibilities". The Pointe's site says 3,100,000 SF. One of them is out of date.
3. **The privacy policy names Reddoor for now.** `/privacy` gives the legal name **Reddoor Creative**, contact **info@reddoorla.com**, effective 2026-12-15, as on the Tower (home base `decisions/2026-12-13-0059-p1-145-tower-privacy-values.md`), because the live site names no owner and no privacy contact. Worthe should give the legal entity that runs the site and a privacy contact address. Changing them is a one-line edit to `src/lib/site-config.json`.
4. **Does the film need captions?** The splash film has none, on the live site or here. If it has speech, captions are a code change: the frozen page's `<video>` has no captions track and the `frozen_page` type has no captions field.
5. **No page has a meta description.** Live sets none, so search engines write their own snippet. If the client wants to control it, each document's `meta_description` field takes one sentence. The rebuild leaves them empty rather than invent copy.
6. **Alt text for review.** Every image has an entry in `scripts/seed/alt-text.json` (96 files, each marked `clientReview: true`): 87 with alt text written from what they show, and 9 marked decorative, which stay silent. Four groups need a client eye:
   - the stats panels that are pictures of text: the alt repeats the figures as the image shows them;
   - photos whose building is named by inference from the page around them;
   - the stacking plans and floor plates on the building pages, described in general terms only;
   - the logo strips, named by recognition.
7. **`/tower-01` and `/tower-02`** still answer 200 on the live site and are in its sitemap. They are 2023 design prototypes no page links to. The rebuild sends both to `/` with a permanent redirect and leaves them out of the sitemap (the brief's decision). No answer needed unless the client still uses them.

## Findings

- **The display serif needs a licence or a substitute.** Blux served `lstb` from its own Adobe Fonts kit. Its name table identifies it as **FreightText Pro Medium**, a commercial face. We hold no licence to self-host it. The rebuild uses **Newsreader** (SIL Open Font License, self-hosted) in its place at 93.4% size, so lines break close to where they do on live. The difference is visible in the serif headings. The options are the operator's: buy a FreightText web licence and self-host it, keep Newsreader, or pick another open face. The Montserrat the rest of the site uses is open-licensed and self-hosted.
- **The map works now.** The rebuild draws `/burbank`'s map with MapLibre and OpenFreeMap tiles: no key, no Google account.
- **Analytics.** The rebuild ships no analytics. A GA4 property is a launch decision (runbook step 7).
- **`/privacy` has the starter's chrome, not the site's.** It shows a logo and a footer link, but no site nav, so a visitor who lands there directly has no menu back into the site (review round 2). A frozen page carries its own nav; `/privacy` is the starter's route. Not changed in the rebuild.
- **`/privacy` does not name Prismic.** Every image and the splash films load from Prismic's CDN (`images.prismic.io`, `*.cdn.prismic.io`), so a visitor's browser sends Prismic its IP address. The policy lists the third parties the build admits (Netlify, OpenFreeMap) but treats the CMS as first-party, as the starter does on every site. Whether the policy should name it is the operator's call; it would be one more entry in `src/routes/privacy/+page.svelte`.

## DNS for batch 2

Worthe IT makes these changes in Cloudflare (nameservers `kara` and `nero.ns.cloudflare.com`, the account shared with worthe.com), asked by the operator through Tim. No agent sends the request. Read on 12-15:

- the apex `theburbankportfolio.com` has two A records, `54.214.2.207` and `54.214.8.151` (Blux's);
- `www` is a CNAME to `h.blux.com`;
- MX is Mimecast (`us-smtp-inbound-1` and `-2.mimecast.com`), and the SPF TXT includes Mimecast, Outlook and emailsignatures365.

1. Remove every A, AAAA and CNAME record on the apex and on `www`.
2. Add:

| Name                             | Type  | Value                               | Proxy                                                 |
| -------------------------------- | ----- | ----------------------------------- | ----------------------------------------------------- |
| `theburbankportfolio.com` (apex) | A     | `75.2.60.5`                         | DNS only (grey), so Netlify can issue the certificate |
| `www`                            | CNAME | `the-burbank-portfolio.netlify.app` | DNS only (grey)                                       |

**Do not touch MX, SPF or any other TXT record.** Mail runs through Mimecast and must not move. The apex becomes the primary address and `www` redirects to it (fleet rule); today's site is served at `www`, so the Turso `url` changes at launch. Read A, AAAA, MX and TXT before and after, for the launch notes.
