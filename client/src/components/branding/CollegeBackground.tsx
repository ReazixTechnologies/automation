import { useState } from 'react';

const BUILDING_IMAGE = '/assets/college/rcpit-building.jpg';

/**
 * The global application backdrop: the RCPIT campus photograph, held at low
 * opacity and pinned to the viewport so it reads faintly through every card
 * and panel (whose surfaces are themselves lightly translucent — see
 * `--color-surface` in `index.css`), not just in the gaps between them.
 *
 * If `public/assets/college/rcpit-building.jpg` is not present, this falls back
 * to a plain institutional tint rather than substituting a different photo —
 * see `public/assets/college/README.md` for how to add the real one.
 */
export function CollegeBackground() {
  const [hasPhoto, setHasPhoto] = useState(true);

  return (
    <div aria-hidden="true" className="pointer-events-none fixed inset-0 -z-10 overflow-hidden print:hidden">
      <div className="absolute inset-0 bg-canvas" />

      {hasPhoto && (
        <img
          src={BUILDING_IMAGE}
          alt=""
          onError={() => setHasPhoto(false)}
          className="absolute inset-0 size-full scale-105 object-cover opacity-[0.16]"
        />
      )}

      {!hasPhoto && (
        // A quiet navy wash keyed to the institutional palette. Deliberately
        // abstract: no stand-in photograph of a building that is not RCPIT.
        <div
          className="absolute inset-0 opacity-[0.06]"
          style={{
            backgroundImage:
              'linear-gradient(115deg, var(--color-navy) 0%, transparent 55%), ' +
              'linear-gradient(0deg, var(--color-navy) 0%, transparent 40%)',
          }}
        />
      )}
    </div>
  );
}
