import Image from 'next/image'
import { cn } from '@/lib/utils'
import { SHOW_UNCONFIRMED, type Photo } from '@/content/site/claims'

// Stand-in panels differ a little from one another so a slider or a band of
// them still reads as separate pictures before the real photos arrive.
const TONES = ['#223056', '#1b2850', '#2b3a66', '#18233f']

/**
 * A photo, or a plain navy panel while the photo has not been supplied, so
 * the site is complete before any picture arrives. Files come from
 * public/site/photos/, written by scripts/site-photos.mjs with all metadata
 * removed.
 */
export function PhotoSlot({
  photo,
  ratio = 'aspect-[4/3]',
  cover = false,
  sizes = '(min-width: 1024px) 50vw, 100vw',
  eager = false,
  label,
  tone = 0,
  className,
}: {
  photo: Photo
  /** Tailwind aspect-ratio class for the box. Ignored when `cover` is set. */
  ratio?: string
  /** Fill the positioned parent instead of making a box of its own. */
  cover?: boolean
  sizes?: string
  /** Above-the-fold image: load at once. */
  eager?: boolean
  /** Large faint word shown on the stand-in panel. */
  label?: string
  /** Which stand-in shade to use. */
  tone?: number
  className?: string
}) {
  const box = cover ? 'absolute inset-0' : cn('relative', ratio)

  if (photo.file) {
    return (
      <div className={cn('overflow-hidden bg-primary/10', !cover && 'rounded-lg', box, className)}>
        <Image
          src={`/site/photos/${photo.file}`}
          alt={photo.alt}
          fill
          sizes={sizes}
          className="object-cover"
          style={photo.focus ? { objectPosition: photo.focus } : undefined}
          loading={eager ? 'eager' : 'lazy'}
          fetchPriority={eager ? 'high' : 'auto'}
        />
      </div>
    )
  }

  return (
    <div
      role="img"
      aria-label={photo.alt}
      className={cn('overflow-hidden', !cover && 'rounded-lg', box, className)}
      style={{
        backgroundColor: TONES[tone % TONES.length],
        backgroundImage:
          'repeating-linear-gradient(135deg, transparent 0 22px, rgba(255,255,255,0.04) 22px 23px)',
      }}
    >
      {label && (
        <span
          aria-hidden
          className="absolute -bottom-[0.12em] left-[4%] whitespace-nowrap text-[clamp(3.5rem,13vw,11rem)] font-semibold leading-none tracking-tight text-white/[0.07]"
        >
          {label}
        </span>
      )}
      <span aria-hidden className="absolute left-5 top-5 size-2.5 bg-[#c9a868]" />
      {SHOW_UNCONFIRMED && !cover && (
        <span className="absolute inset-x-5 bottom-4 text-xs text-white/60">
          {`Photo to come: ${photo.alt}`}
        </span>
      )}
    </div>
  )
}
