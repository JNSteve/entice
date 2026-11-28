import type { Photo } from '@/content/site/claims'
import { PhotoSlot } from './photo-slot'

/**
 * A band of photos that slides past continuously and pauses under the
 * pointer. Pure CSS (globals.css, .site-band): the track holds the set twice
 * and travels half its own width, so the loop has no seam. The second copy is
 * hidden from assistive technology. Stops for reduced-motion visitors, who
 * can still scroll it sideways.
 */
export function PhotoBand({
  photos,
  seconds = 60,
}: {
  photos: Photo[]
  /** Time for one full pass. */
  seconds?: number
}) {
  const set = (hidden: boolean) =>
    photos.map((photo, i) => (
      <li
        key={`${hidden ? 'b' : 'a'}-${i}`}
        aria-hidden={hidden || undefined}
        className="w-[72vw] shrink-0 sm:w-[26rem] lg:w-[30rem]"
      >
        <PhotoSlot
          photo={photo}
          tone={i}
          ratio={i % 3 === 1 ? 'aspect-[4/5] sm:aspect-[4/3]' : 'aspect-[4/3]'}
          sizes="(min-width: 1024px) 30rem, (min-width: 640px) 26rem, 72vw"
        />
      </li>
    ))

  return (
    <div className="site-band overflow-x-auto overflow-y-hidden motion-safe:overflow-x-hidden">
      <ul
        className="site-band-track flex w-max gap-6 pr-6"
        style={{ '--band-duration': `${seconds}s` } as React.CSSProperties}
      >
        {set(false)}
        {set(true)}
      </ul>
    </div>
  )
}
