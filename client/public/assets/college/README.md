# College imagery

## `rcpit-logo.png`

The Shirpur Education Society crest, taken from the institute's own published
placement poster in `../achievements/`.

## `rcpit-lockup.png`

The full branding lockup (crest + institute name + "An Autonomous Institute"),
from the same source. Kept for reference; the application renders this lockup as
live text in `RCPITBranding.tsx` so it stays crisp at every size.

## `rcpit-building.jpg`

The real RCPIT campus photograph (sky, main building, grounds), supplied by
the user. `CollegeBackground.tsx` renders it fixed behind every route at low
opacity (~16%); `--color-surface` / `--color-canvas` in `index.css` are
themselves lightly translucent so the photo reads faintly through every card
and panel, not just the gaps between them — "instead of a white background."

If this file is ever removed, the backdrop falls back to a plain navy tint
rather than substituting a different photo — deliberately abstract, rather
than a photograph of some other campus standing in for RCPIT. To replace it,
drop a new campus photograph here with exactly this name (a wide landscape
shot of around 1920x1080 or larger works best); no code change is needed.
