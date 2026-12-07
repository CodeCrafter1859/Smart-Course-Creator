type Anchor = { left: number; top: number; bottom: number; width: number }
type Viewport = { left: number; top: number; width: number; height: number }

export function dropdownPlacement(anchor: Anchor, viewport: Viewport, contentHeight = 304, { minWidth = 240, maxHeight: heightLimit = 304 } = {}) {
  const margin = 8
  const gap = 6
  const topEdge = viewport.top + margin
  const bottomEdge = viewport.top + viewport.height - margin
  const below = Math.max(0, bottomEdge - anchor.bottom - gap)
  const above = Math.max(0, anchor.top - topEdge - gap)
  const desiredHeight = Math.min(heightLimit, contentHeight)
  const opensAbove = below < desiredHeight && above > below
  const maxHeight = Math.min(desiredHeight, Math.max(0, viewport.height - margin * 2), opensAbove ? above : below)
  const width = Math.min(Math.max(anchor.width, minWidth), Math.max(0, viewport.width - margin * 2))
  const left = Math.max(viewport.left + margin, Math.min(anchor.left, viewport.left + viewport.width - margin - width))
  const top = Math.max(topEdge, Math.min(opensAbove ? anchor.top - gap - maxHeight : anchor.bottom + gap, bottomEdge - maxHeight))
  return { top, left, width, maxHeight }
}
