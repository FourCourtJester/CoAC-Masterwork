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
  color,
}: {
  icon?: string
  quality?: number
  size?: 'small' | 'medium' | 'large' | 'xlarge'
  alt?: string
  /** Frame colour, instead of a quality colour (class colours). */
  color?: string
}) {
  return (
    <img
      className={`item-icon item-icon-${size}${quality !== undefined ? ` q${quality}` : ''}${color ? ' item-icon-colored' : ''}`}
      style={color ? { color } : undefined}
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
