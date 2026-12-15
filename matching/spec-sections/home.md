## home

`/` on the live site against `/` on the build: the frozen template
`src/lib/frozen-page/frozen/home.html` filled from the `frozen_page` document
`home`. Written 2026-12-15 from the capture
(`matching/spec/capture/pages/index.html.txt`) and a settled Playwright probe of live at 1440 and
390 (3s after load). Page height on live: 2666px at 1440, 4330px at 390.

### Section census

The coverage denominator: every top-level band in `#page-content`, then the
footer. The gate runs with no anchors (`harness.json`), so it scores page-diff's own
page blocks; this table is what a FAIL's y range is read against.

| #   | live id        | first text                                         | y at 1440 | h at 1440 | y at 390 | h at 390 |
| --- | -------------- | -------------------------------------------------- | --------- | --------- | -------- | -------- |
| 0   | `page-block-0` | 13 Buildings                                       | 0         | 900       | 0        | 900      |
| 1   | `page-block-2` | Premier office space among the biggest names in en | 900       | 513       | 900      | 513      |
| 2   | `page-block-4` | Properties                                         | 1412      | 801       | 1412     | 2401     |
| 3   | `page-block-6` | (no text)                                          | 2666      | 0         | 4330     | 0        |
| 4   | `footer0`      | Leasing Team                                       | 2213      | 453       | 3813     | 517      |

### Per-section spec

The template is live's own markup and stylesheet, so each band's geometry is
live's by construction; what can move it is listed in `matching/LEDGER.md`
(the patches, the self-hosted fonts, and the headline face).
