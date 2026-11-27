import Image from 'next/image'
import { cn } from '@/lib/utils'
import { SHOW_UNCONFIRMED, type Photo } from '@/content/site/claims'

/**
 * A photo, or a plain navy panel while the photo has not been supplied, so
 * the site is complete before any picture arrives. Files come from
 * public/site/photos/, written by scripts/site-photos.mjs with all metadata
 * removed.
 */
export function PhotoSlot({
  photo,
  ratio = 'aspect-[4/3]',
  sizes = '(min-width: 1024px) 50vw, 100vw',
  eager = false,
  className,
}: {
  photo: Photo
  /** Tailwind aspect-ratio class for the box. */
  ratio?: string
  sizes?: string
  /** Above-the-fold image: load at once. */
  eager?: boolean
  className?: string
}) {
  if (photo.file) {
    return (
      <div className={cn('relative overflow-hidden rounded-md bg-primary/10', ratio, className)}>
        <Image
          src={`/site/photos/${photo.file}`}
          alt={photo.alt}
          fill
          sizes={sizes}
          className="object-cover"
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
      className={cn('relative overflow-hidden rounded-md', ratio, className)}
      style={{
        backgroundColor: '#223056',
        backgroundImage:
          'repeating-linear-gradient(135deg, transparent 0 18px, rgba(255,255,255,0.045) 18px 19px)',
      }}
    >
      <span aria-hidden className="absolute left-5 top-5 size-2.5 bg-[#c9a868]" />
      {SHOW_UNCONFIRMED && (
        <span className="absolute inset-x-5 bottom-4 text-xs text-white/60">
          {`Photo to come: ${photo.alt}`}
        </span>
      )}
    </div>
  )
}
