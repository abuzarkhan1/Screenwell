export type LayoutDeviceKind = 'phone' | 'tablet' | 'watch' | 'browser' | 'laptop' | 'desktop'

/** Which device silhouettes a layout preview should show. */
export function layoutPreviewDevices(presetId: string): LayoutDeviceKind[] {
  if (presetId.includes('browser') && presetId.includes('phone')) return ['browser', 'phone']
  if (presetId.includes('tablet') && presetId.includes('phone')) return ['tablet', 'phone']
  if (presetId.includes('trio')) return ['phone', 'phone', 'phone']
  if (presetId.includes('pair')) return ['phone', 'phone']
  if (presetId.includes('browser')) return ['browser']
  if (presetId.includes('laptop')) return ['laptop']
  if (presetId.includes('tablet')) return ['tablet']
  if (presetId.includes('desktop')) return ['desktop']
  return ['phone']
}
