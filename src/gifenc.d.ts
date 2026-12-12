declare module 'gifenc' {
  export type GifColor = [number, number, number]
  export type GifPalette = GifColor[]

  export interface GifFrameOptions {
    palette?: GifPalette
    delay?: number
    repeat?: number
    dispose?: number
  }

  export interface GifEncoder {
    writeFrame(index: Uint8Array, width: number, height: number, options?: GifFrameOptions): void
    finish(): void
    bytes(): Uint8Array
    bytesView(): Uint8Array
  }

  export interface GifPaletteOptions {
    format?: 'rgb565' | 'rgb444' | 'rgba4444'
  }

  export function GIFEncoder(options?: { initialCapacity?: number; auto?: boolean }): GifEncoder
  export function quantize(rgba: Uint8Array | Uint8ClampedArray, maxColors: number, options?: GifPaletteOptions): GifPalette
  export function applyPalette(rgba: Uint8Array | Uint8ClampedArray, palette: GifPalette, format?: GifPaletteOptions['format']): Uint8Array
}
