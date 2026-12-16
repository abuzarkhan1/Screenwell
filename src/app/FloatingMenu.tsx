import { useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'

interface FloatingMenuProps {
  anchor: HTMLElement | null
  open: boolean
  className: string
  role: 'menu' | 'group'
  label: string
  surfaceRef?: (node: HTMLDivElement | null) => void
  children: ReactNode
}

/**
 * Menus that belong to a trigger inside the rail, rendered at the document root so
 * the rail's overflow can never clip them.
 */
export function FloatingMenu({ anchor, open, className, role, label, surfaceRef, children }: FloatingMenuProps) {
  const ref = useRef<HTMLDivElement>(null)
  const [box, setBox] = useState<{ top: number; left: number } | null>(null)

  useLayoutEffect(() => {
    if (!open || !anchor) {
      setBox(null)
      return
    }

    const update = () => {
      const trigger = anchor.getBoundingClientRect()
      const width = ref.current?.offsetWidth ?? 220
      const height = ref.current?.offsetHeight ?? 0
      const left = Math.max(8, Math.min(window.innerWidth - width - 8, trigger.right - width))
      const top = trigger.bottom + 8 + height > window.innerHeight - 8
        ? Math.max(8, trigger.top - height - 8)
        : trigger.bottom + 8
      setBox((current) => current && Math.abs(current.top - top) < 0.5 && Math.abs(current.left - left) < 0.5
        ? current
        : { top, left })
    }

    update()
    window.addEventListener('resize', update)
    window.addEventListener('scroll', update, true)
    return () => {
      window.removeEventListener('resize', update)
      window.removeEventListener('scroll', update, true)
    }
  }, [anchor, open, box === null])

  if (!open || !anchor) return null

  return createPortal(
    <div
      ref={(node) => {
        ref.current = node
        surfaceRef?.(node)
      }}
      className={`${className} is-floating`}
      role={role}
      aria-label={label}
      style={{
        position: 'fixed',
        top: box?.top ?? -9999,
        left: box?.left ?? -9999,
      }}
    >
      {children}
    </div>,
    document.body,
  )
}
