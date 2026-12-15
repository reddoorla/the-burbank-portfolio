## properties

`/properties` on the live site against `/properties` on the build: the frozen template
`src/lib/frozen-page/frozen/properties.html` filled from the `frozen_page` document
`properties`. Written 2026-12-15 from the capture
(`matching/spec/capture/pages/properties/index.html.txt`) and a settled Playwright probe of live at 1440 and
390 (3s after load). Page height on live: 7003px at 1440, 8653px at 390.

### Section census

The coverage denominator: every top-level band in `#page-content`, then the
footer. The gate runs with no anchors (`harness.json`), so it scores page-diff's own
page blocks; this table is what a FAIL's y range is read against.

| #   | live id         | first text                                         | y at 1440 | h at 1440 | y at 390 | h at 390 |
| --- | --------------- | -------------------------------------------------- | --------- | --------- | -------- | -------- |
| 0   | `page-block-0`  | Properties                                         | 0         | 810       | 0        | 400      |
| 1   | `page-block-1`  | Class A office space and                           | 810       | 503       | 400      | 551      |
| 2   | `page-block-2`  | PRESENTED BY                                       | 1313      | 263       | 951      | 355      |
| 3   | `page-block-3`  | Worthe and Blackstone share a vision to create a n | 1576      | 508       | 1306     | 616      |
| 4   | `page-block-4`  | Pinnacle I & II                                    | 2084      | 392       | 1922     | 412      |
| 5   | `page-block-5`  | The Pointe                                         | 2475      | 821       | 2333     | 2461     |
| 6   | `page-block-6`  | Media Studios                                      | 3296      | 392       | 4794     | 412      |
| 7   | `page-block-7`  | OUR TENANTS TAKE THEIR SPACES TO THE NEXT LEVEL    | 3688      | 257       | 5206     | 281      |
| 8   | `page-block-8`  | Hasbro                                             | 3944      | 811       | 5486     | 401      |
| 9   | `page-block-9`  | PLENTIFUL AMENITIES                                | 4755      | 585       | 5887     | 1449     |
| 10  | `page-block-10` | The Tower                                          | 5339      | 811       | 7335     | 401      |
| 11  | `page-block-11` | Come be a part of it.                              | 6150      | 400       | 7736     | 400      |
| 12  | `footer0`       | Leasing Team                                       | 6550      | 453       | 8136     | 517      |

### Per-section spec

The template is live's own markup and stylesheet, so each band's geometry is
live's by construction; what can move it is listed in `matching/LEDGER.md`
(the patches, the self-hosted fonts, and the headline face).
