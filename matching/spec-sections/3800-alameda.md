## 3800-alameda

`/3800-alameda` on the live site against `/3800-alameda` on the build: the frozen template
`src/lib/frozen-page/frozen/3800-alameda.html` filled from the `frozen_page` document
`3800-alameda`. Written 2026-12-15 from the capture
(`matching/spec/capture/pages/3800-alameda/index.html.txt`) and a settled Playwright probe of live at 1440 and
390 (3s after load). Page height on live: 5138px at 1440, 4034px at 390.

### Section census

The coverage denominator: every top-level band in `#page-content`, then the
footer. The gate runs with no anchors (`harness.json`), so it scores page-diff's own
page blocks; this table is what a FAIL's y range is read against.

| #   | live id        | first text            | y at 1440 | h at 1440 | y at 390 | h at 390 |
| --- | -------------- | --------------------- | --------- | --------- | -------- | -------- |
| 0   | `page-block-0` | 3800 Alameda          | 0         | 810       | 0        | 219      |
| 1   | `page-block-1` | Specifications        | 810       | 813       | 219      | 1625     |
| 2   | `page-block-2` | STACKING PLAN         | 1623      | 233       | 1844     | 233      |
| 3   | `page-block-3` | (no text)             | 1856      | 1386      | 2077     | 587      |
| 4   | `page-block-4` | ON-SITE AMENITIES     | 3242      | 233       | 2665     | 233      |
| 5   | `page-block-5` | Lobby                 | 3474      | 811       | 2897     | 220      |
| 6   | `page-block-6` | Come be a part of it. | 4285      | 400       | 3117     | 400      |
| 7   | `footer0`      | Leasing Team          | 4685      | 453       | 3517     | 517      |

### Per-section spec

The template is live's own markup and stylesheet, so each band's geometry is
live's by construction; what can move it is listed in `matching/LEDGER.md`
(the patches, the self-hosted fonts, and the headline face).
