## burbank

`/burbank` on the live site against `/burbank` on the build: the frozen template
`src/lib/frozen-page/frozen/burbank.html` filled from the `frozen_page` document
`burbank`. Written 2026-12-15 from the capture
(`matching/spec/capture/pages/burbank/index.html.txt`) and a settled Playwright probe of live at 1440 and
390 (3s after load). Page height on live: 6016px at 1440, 6800px at 390.

### Section census

The coverage denominator: every top-level band in `#page-content`, then the
footer. The gate runs with no anchors (`harness.json`), so it scores page-diff's own
page blocks; this table is what a FAIL's y range is read against.

| #   | live id        | first text                                         | y at 1440 | h at 1440 | y at 390 | h at 390 |
| --- | -------------- | -------------------------------------------------- | --------- | --------- | -------- | -------- |
| 0   | `page-block-0` | Burbank                                            | 0         | 810       | 0        | 400      |
| 1   | `page-block-1` | Be part of the community among the biggest names i | 810       | 455       | 400      | 503      |
| 2   | `page-block-2` | MAJOR STUDIOS                                      | 1264      | 506       | 902      | 1310     |
| 3   | `page-block-3` | Warner Brothers Studios                            | 1769      | 811       | 2211     | 401      |
| 4   | `page-block-4` | EXPLORE ALL BURBANK HAS TO OFFER                   | 2580      | 403       | 2612     | 427      |
| 5   | `page-block-5` | Map                                                | 2983      | 1370      | 3039     | 2444     |
| 6   | `page-block-6` | Food Trucks                                        | 4352      | 811       | 5482     | 401      |
| 7   | `page-block-7` | Come be a part of it.                              | 5163      | 400       | 5883     | 400      |
| 8   | `footer0`      | Leasing Team                                       | 5563      | 453       | 6283     | 517      |

### Per-section spec

The template is live's own markup and stylesheet, so each band's geometry is
live's by construction; what can move it is listed in `matching/LEDGER.md`
(the patches, the self-hosted fonts, and the headline face).
