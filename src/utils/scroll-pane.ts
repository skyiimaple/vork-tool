const PAGE_KEYS = new Set(['PageDown', 'PageUp', 'Home', 'End', 'ArrowDown', 'ArrowUp', ' '])

function isEditable(target: EventTarget | null) {
  if (!(target instanceof HTMLElement)) return false
  return Boolean(target.closest('input, textarea, select, [contenteditable="true"]'))
}

function canScroll(pane: HTMLElement) {
  return pane.scrollHeight > pane.clientHeight + 1
}

function nestedScroller(start: EventTarget | null, pane: HTMLElement) {
  let node = start instanceof Element ? start : null
  while (node && node !== pane && node !== document.body) {
    if (node instanceof HTMLElement) {
      const overflowY = getComputedStyle(node).overflowY
      if ((overflowY === 'auto' || overflowY === 'scroll') && canScroll(node)) return node
    }
    node = node.parentElement
  }
  return null
}

function isHorizontalWheel(event: WheelEvent) {
  if (event.shiftKey && Math.abs(event.deltaX) <= Math.abs(event.deltaY)) return true
  return Math.abs(event.deltaX) > Math.abs(event.deltaY)
}

function keyDelta(event: KeyboardEvent, pane: HTMLElement) {
  const page = Math.max(pane.clientHeight - 48, Math.round(pane.clientHeight * 0.9))
  if (event.key === 'Home') return -pane.scrollHeight
  if (event.key === 'End') return pane.scrollHeight
  if (event.key === 'PageDown' || (event.key === ' ' && !event.shiftKey)) return page
  if (event.key === 'PageUp' || (event.key === ' ' && event.shiftKey)) return -page
  if (event.key === 'ArrowDown') return 48
  if (event.key === 'ArrowUp') return -48
  return 0
}

export function resetScrollPane(selector: string) {
  const pane = document.querySelector<HTMLElement>(selector)
  if (pane) pane.scrollTop = 0
}

export function bindScrollPane(getPane: () => HTMLElement | null) {
  const onKeyDown = (event: KeyboardEvent) => {
    if (event.defaultPrevented || event.metaKey || event.ctrlKey || event.altKey) return
    if (!PAGE_KEYS.has(event.key) || isEditable(event.target)) return
    if (event.key === ' ' && event.target instanceof HTMLElement) {
      if (event.target.closest('button, a, [role="button"], [role="tab"]')) return
    }
    const pane = getPane()
    if (!pane || !canScroll(pane)) return
    if (nestedScroller(event.target, pane)) return
    const delta = keyDelta(event, pane)
    if (!delta) return
    pane.scrollTop += delta
    event.preventDefault()
  }

  const onWheel = (event: WheelEvent) => {
    if (event.ctrlKey || event.defaultPrevented) return
    if (isHorizontalWheel(event)) return
    const pane = getPane()
    if (!pane || !canScroll(pane)) return
    const target = event.target
    if (target instanceof Node && pane.contains(target)) return
    if (nestedScroller(target, pane)) return
    pane.scrollTop += event.deltaY
    event.preventDefault()
  }

  window.addEventListener('keydown', onKeyDown)
  window.addEventListener('wheel', onWheel, { passive: false })
  return () => {
    window.removeEventListener('keydown', onKeyDown)
    window.removeEventListener('wheel', onWheel)
  }
}
