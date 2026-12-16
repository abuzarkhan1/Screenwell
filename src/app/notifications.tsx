import { useEffect, useState } from 'react'

/**
 * One, quiet place for confirmations ("Copied", "Performance mode on"). It replaces stacked inline
 * banners so the shell never explains itself in three different voices (AGENTS.md: cut helper
 * text). Messages announce politely and disappear on their own.
 */
export interface Notification {
  id: number
  message: string
  tone: 'info' | 'error' | 'success'
  thumbnail?: string
}

type Listener = (notification: Notification) => void

const listeners = new Set<Listener>()
let nextId = 1
let lastMessage = ''
let lastAt = 0

export function notify(
  message: string,
  tone: Notification['tone'] = 'info',
  thumbnail?: string,
): void {
  const now = Date.now()
  // A double click should not stack the same sentence twice.
  if (message === lastMessage && now - lastAt < 1200) return
  lastMessage = message
  lastAt = now
  const notification = { id: nextId++, message, tone, ...(thumbnail ? { thumbnail } : {}) }
  listeners.forEach((listener) => listener(notification))
}

export function NotificationHost() {
  const [items, setItems] = useState<Notification[]>([])

  useEffect(() => {
    const timers = new Map<number, ReturnType<typeof setTimeout>>()
    const unsubscribe = subscribeNotifications((notification) => {
      setItems((current) => [...current.slice(-2), notification])
      timers.set(
        notification.id,
        setTimeout(
          () => {
            setItems((current) =>
              current.filter((item) => item.id !== notification.id),
            )
            timers.delete(notification.id)
            if (notification.thumbnail) URL.revokeObjectURL(notification.thumbnail)
          },
          notification.thumbnail ? 6500 : notification.tone === 'error' ? 4200 : 2600,
        ),
      )
    })
    return () => {
      unsubscribe()
      timers.forEach((timer) => clearTimeout(timer))
    }
  }, [])

  return (
    <div className="notification-host" aria-live="polite" aria-atomic="false">
      {items.map((item) => (
        <output
          key={item.id}
          className={`notification-item${
            item.tone === 'error'
              ? ' is-error'
              : item.tone === 'success'
                ? ' is-success'
                : ''
          }`}
        >
          {item.thumbnail && <img className="notification-thumbnail" src={item.thumbnail} alt="" />}
          <span>{item.message}</span>
        </output>
      ))}
    </div>
  )
}

function subscribeNotifications(listener: Listener): () => void {
  listeners.add(listener)
  return () => listeners.delete(listener)
}
