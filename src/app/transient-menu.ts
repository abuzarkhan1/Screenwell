import { useCallback, useEffect, useRef, useState } from 'react'

/**
 * One transient surface owns the screen at a time.
 *
 * Every popover, menu and inline editor registers through this hook, so opening a second one
 * closes the first (G174), Escape closes the active one before anything else (G175), navigation
 * clears all of them (G176), and focus returns to the control that opened the surface (G049, G173).
 */
type MenuKey = string

let activeKey: MenuKey | null = null
const listeners = new Set<(key: MenuKey | null) => void>()

function publish(next: MenuKey | null): void {
  activeKey = next
  listeners.forEach((listener) => listener(next))
}

export function closeTransientMenus(): void {
  if (activeKey !== null) publish(null)
}

export function activeTransientMenu(): MenuKey | null {
  return activeKey
}

interface TransientMenuOptions {
  /** Close when the pointer lands outside both the surface and its trigger. */
  dismissOutside?: boolean
  /** Restore focus to the trigger on close; off for menus dismissed by choosing an item that moves focus. */
  restoreFocus?: boolean
}

export function useTransientMenu(key: MenuKey, options: TransientMenuOptions = {}) {
  const { dismissOutside = true, restoreFocus = true } = options
  const [open, setOpen] = useState(false)
  const triggerRef = useRef<HTMLElement | null>(null)
  const surfaceRef = useRef<HTMLElement | null>(null)

  useEffect(() => {
    const listener = (next: MenuKey | null) => {
      if (next !== key) setOpen(false)
    }
    listeners.add(listener)
    return () => { listeners.delete(listener) }
  }, [key])

  const close = useCallback((restore = restoreFocus) => {
    setOpen(false)
    if (activeKey === key) publish(null)
    if (restore) {
      const trigger = triggerRef.current
      // Wait one frame so the surface is unmounted before focus moves.
      requestAnimationFrame(() => trigger?.focus({ preventScroll: true }))
    }
  }, [key, restoreFocus])

  const toggle = useCallback(() => {
    if (activeKey === key) {
      close()
      return
    }
    setOpen(true)
    publish(key)
  }, [close, key])

  const openMenu = useCallback(() => {
    setOpen(true)
    publish(key)
  }, [key])

  useEffect(() => {
    if (!open || !dismissOutside) return
    const onPointerDown = (event: PointerEvent) => {
      const target = event.target
      if (!(target instanceof Node)) return
      if (surfaceRef.current?.contains(target) || triggerRef.current?.contains(target)) return
      close(false)
    }
    document.addEventListener('pointerdown', onPointerDown, true)
    return () => document.removeEventListener('pointerdown', onPointerDown, true)
  }, [close, dismissOutside, open])

  return { open, toggle, close, openMenu, triggerRef, surfaceRef, isActive: open }
}

/** Escape closes the active transient surface first, then hands the key to the page. */
export function useEscapeOwnership(onFreeEscape?: () => void): void {
  const handler = useRef(onFreeEscape)
  handler.current = onFreeEscape
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape' || event.defaultPrevented) return
      if (activeKey !== null) {
        event.preventDefault()
        event.stopPropagation()
        closeTransientMenus()
        return
      }
      handler.current?.()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [])
}
