import type { Photo } from '@/content/site/claims'
import { cn } from '@/lib/utils'
import { Reveal } from './motion'
import { PhotoSlot } from './photo-slot'

// Columns for each count the row is used for. Four sit two by two on a phone.
const COLUMNS: Record<number, string> = {
  1: 'grid-cols-1',
  2: 'grid-cols-2',
  3: 'grid-cols-1 sm:grid-cols-3',
  4: 'grid-cols-2 lg:grid-cols-4',
  5: 'grid-cols-2 sm:grid-cols-3 lg:grid-cols-5',
}

/**
 * A still row of a few photos, for when there are too few for the sliding
 * band (photo-band.tsx) to pass without visibly repeating. Each picture comes
 * in a beat after the one before it.
 */
export function PhotoRow({ photos }: { photos: Photo[] }) {
  return (
    <ul
      className={cn(
        'site-shell grid gap-4 lg:gap-6',
        COLUMNS[photos.length] ?? 'grid-cols-2 lg:grid-cols-4'
      )}
    >
      {photos.map((photo, i) => (
        <li key={photo.file ?? i}>
          <Reveal delay={i * 90}>
            <PhotoSlot
              photo={photo}
              tone={i}
              ratio="aspect-[4/5]"
              sizes="(min-width: 1024px) 25vw, 50vw"
            />
          </Reveal>
        </li>
      ))}
    </ul>
  )
}
