import { describe, expect, it } from 'vitest'
import { DEVICE_REGISTRY } from './device-registry'
import { DEVICE_IDS } from '../../schemas/project'

describe('device registry', () => {
  it('covers all six device families with a varied, schema-backed catalog', () => {
    const devices = Object.values(DEVICE_REGISTRY)
    expect([...new Set(devices.map((device) => device.category))].sort()).toEqual([
      'browser', 'desktop', 'laptop', 'phone', 'tablet', 'watch',
    ])
    expect(devices).toHaveLength(DEVICE_IDS.length)
    expect(devices.map((device) => device.id).sort()).toEqual([...DEVICE_IDS].sort())
    expect(new Set(devices.map((device) => device.design)).size).toBeGreaterThan(5)
  })

  it('keeps each screen mask within its frame bounds', () => {
    for (const device of Object.values(DEVICE_REGISTRY)) {
      expect(device.screen.x).toBeGreaterThanOrEqual(0)
      expect(device.screen.y).toBeGreaterThanOrEqual(0)
      expect(device.screen.width).toBeGreaterThan(0)
      expect(device.screen.height).toBeGreaterThan(0)
      expect(device.screen.x + device.screen.width).toBeLessThanOrEqual(device.width)
      expect(device.screen.y + device.screen.height).toBeLessThanOrEqual(device.height)
      expect(device.screen.radius).toBeLessThanOrEqual(Math.min(device.screen.width, device.screen.height) / 2)
      expect(device.body.width).toBeGreaterThan(0)
      expect(device.body.height).toBeGreaterThan(0)
      expect(device.body.x).toBeGreaterThanOrEqual(0)
      expect(device.body.y).toBeGreaterThanOrEqual(0)
      expect(device.body.x + device.body.width).toBeLessThanOrEqual(device.width)
      expect(device.body.y + device.body.height).toBeLessThanOrEqual(device.height)
      expect(device.screen.x).toBeGreaterThanOrEqual(device.body.x)
      expect(device.screen.y).toBeGreaterThanOrEqual(device.body.y)
      expect(device.screen.x + device.screen.width).toBeLessThanOrEqual(device.body.x + device.body.width)
      expect(device.screen.y + device.screen.height).toBeLessThanOrEqual(device.body.y + device.body.height)
    }
  })
})
