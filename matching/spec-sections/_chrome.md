## shared chrome

Every page carries its own copy of the header and footer in its frozen
template (`src/lib/frozen-page/frozen/<uid>.html`), as live serves them: the
freeze gives each page's chrome its own slot keys, so the chrome is per page,
not shared. Read from the capture (`matching/spec/capture/pages/`) and measured
on live at 1440 and 390 on 2026-12-15.

- **Header** (`nav#navigation0`, `data-type="sticky-over"`): 67px at 1440 and
  40px at 800px and under, `position:absolute` at the top, `fixed` once the
  page has scrolled past 600px (live's `stickyScrollOffset:600`; measured
  absolute at 599, fixed at 601). On `/` live's script keeps it at opacity 0
  until then. Logo left; Properties, Amenities, Burbank and Contact Us right.
  Below 800px a checkbox menu: the button at `right:4px`, 30 by 21 at x 356
  (390 wide), and open, the button moves to `top:10px` and the four links
  stack at x 16, 59px apart, Montserrat 400 16px `#4b4b6e`.
- **Footer** (`footer0`; `footer1` on `/central-park`): the wordmark, the
  leasing team's two names, numbers and emails, and the CBRE logo; 453px at
  1440, 517px at 390 (`/central-park`'s is 306 and 538). The build adds a
  Privacy line (27px).
