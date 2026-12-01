import type { SyntheticEvent } from 'react'
import { iconUrl, FALLBACK_ICON } from '../data/icons.ts'

/**
 * An item's icon from the game, framed in the item's quality colour. An icon the site doesn't have
 * falls back to the game's question mark, and is hidden if that is missing too.
 */
export function ItemIcon({
  icon,
  quality,
  size = 'medium',
  alt = '',
}: {
  icon?: string
  quality?: number
  size?: 'small' | 'medium' | 'large'
  alt?: string
}) {
  return (
    <img
      className={`item-icon item-icon-${size}${quality !== undefined ? ` q${quality}` : ''}`}
      src={iconUrl(icon ?? FALLBACK_ICON)}
      alt={alt}
      loading="lazy"
      decoding="async"
      draggable={false}
      onError={fallBack}
    />
  )
}

function fallBack(e: SyntheticEvent<HTMLImageElement>) {
  const img = e.currentTarget
  if (img.dataset.fallback) {
    img.style.visibility = 'hidden'
    return
  }
  img.dataset.fallback = 'true'
  img.src = iconUrl(FALLBACK_ICON)
}
