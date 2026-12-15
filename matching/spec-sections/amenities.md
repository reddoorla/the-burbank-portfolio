## amenities

`/amenities` on the live site against `/amenities` on the build: the frozen template
`src/lib/frozen-page/frozen/amenities.html` filled from the `frozen_page` document
`amenities`. Written 2026-12-15 from the capture
(`matching/spec/capture/pages/amenities/index.html.txt`) and a settled Playwright probe of live at 1440 and
390 (3s after load). Page height on live: 6028px at 1440, 7975px at 390.

### Section census

The coverage denominator: every top-level band in `#page-content`, then the
footer. The gate runs with no anchors (`harness.json`), so it scores page-diff's own
page blocks; this table is what a FAIL's y range is read against.

| #   | live id        | first text                           | y at 1440 | h at 1440 | y at 390 | h at 390 |
| --- | -------------- | ------------------------------------ | --------- | --------- | -------- | -------- |
| 0   | `page-block-0` | Amenities                            | 0         | 810       | 0        | 400      |
| 1   | `page-block-1` | Four on-site health clubs.           | 810       | 503       | 400      | 551      |
| 2   | `page-block-2` | FIT Health Club                      | 1312      | 615       | 950      | 879      |
| 3   | `page-block-3` | The Well                             | 1926      | 577       | 1828     | 809      |
| 4   | `page-block-4` | Dining and Coffee                    | 2502      | 528       | 2636     | 730      |
| 5   | `page-block-5` | AMENITY RICH PROPERTIES, ALL FOR YOU | 3030      | 233       | 3366     | 257      |
| 6   | `page-block-6` | Day-to-Day Convenience               | 3262      | 1103      | 3622     | 3036     |
| 7   | `page-block-7` | FIT Health Club                      | 4364      | 811       | 6657     | 401      |
| 8   | `page-block-8` | Come be a part of it.                | 5175      | 400       | 7058     | 400      |
| 9   | `footer0`      | Leasing Team                         | 5575      | 453       | 7458     | 517      |

### Per-section spec

The template is live's own markup and stylesheet, so each band's geometry is
live's by construction; what can move it is listed in `matching/LEDGER.md`
(the patches, the self-hosted fonts, and the headline face).
