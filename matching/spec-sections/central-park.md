## central-park

`/central-park` on the live site against `/central-park` on the build: the frozen template
`src/lib/frozen-page/frozen/central-park.html` filled from the `frozen_page` document
`central-park`. Written 2026-12-15 from the capture
(`matching/spec/capture/pages/central-park/index.html.txt`) and a settled Playwright probe of live at 1440 and
390 (3s after load). Page height on live: 4646px at 1440, 4292px at 390.

### Section census

The coverage denominator: every top-level band in `#page-content`, then the
footer. The gate runs with no anchors (`harness.json`), so it scores page-diff's own
page blocks; this table is what a FAIL's y range is read against.

| #   | live id        | first text            | y at 1440 | h at 1440 | y at 390 | h at 390 |
| --- | -------------- | --------------------- | --------- | --------- | -------- | -------- |
| 0   | `page-block-0` | Central Park          | 0         | 810       | 0        | 219      |
| 1   | `page-block-1` | Specifications        | 810       | 786       | 219      | 1503     |
| 2   | `page-block-2` | STACKING PLAN         | 1596      | 233       | 1722     | 233      |
| 3   | `page-block-3` | (no text)             | 1829      | 1068      | 1955     | 947      |
| 4   | `page-block-4` | ON-SITE AMENITIES     | 2897      | 233       | 2902     | 233      |
| 5   | `page-block-5` | Entrance              | 3129      | 811       | 3134     | 220      |
| 6   | `page-block-6` | Come be a part of it. | 3940      | 400       | 3354     | 400      |
| 7   | `footer1`      | Leasing Team          | 4340      | 306       | 3754     | 538      |

### Per-section spec

The template is live's own markup and stylesheet, so each band's geometry is
live's by construction; what can move it is listed in `matching/LEDGER.md`
(the patches, the self-hosted fonts, and the headline face).
