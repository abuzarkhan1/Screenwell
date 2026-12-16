# Static image export API

`exportStaticImage(scene, options)` renders an artboard-local Konva `Group` into a detached, temporary Konva `Stage` and resolves with a browser-encoded `Blob` plus the actual output format.

```ts
import { exportStaticImage } from './static-image-export'

const result = await exportStaticImage(sceneGroup, {
  sourceWidth: 1200,
  sourceHeight: 675,
  width: 2400,
  height: 1350,
  format: 'png',
})

// result.blob is local; pass it to a download flow if needed.
```

## Signature

```ts
export interface StaticImageExportOptions {
  width: number
  height: number
  sourceWidth: number
  sourceHeight: number
  format?: 'png' | 'jpeg' | 'webp'
  quality?: number
}

export interface StaticImageExportResult {
  blob: Blob
  width: number
  height: number
  requestedFormat: 'png' | 'jpeg' | 'webp'
  format: 'png' | 'jpeg' | 'webp'
  mimeType: 'image/png' | 'image/jpeg' | 'image/webp'
  usedFallback: boolean
}

export function exportStaticImage(
  scene: Konva.Group,
  options: StaticImageExportOptions,
): Promise<StaticImageExportResult>
```

- `scene` must contain the artboard scene in artboard-local coordinates. The clone's root translation, scale, rotation, offset, and skew are normalized; its children are scaled independently on X and Y to fill the requested output dimensions. `sourceWidth` and `sourceHeight` are the artboard dimensions represented by those local coordinates.
- `width` and `height` are positive whole pixels, at most 6000 pixels per side, and at most 32,000,000 pixels total. Video export uses its separate 4000px-per-side and 16,000,000-pixel caps to keep real-time encoding within a practical memory budget.
- `format` defaults to `png`. PNG and WebP retain alpha; JPEG is flattened against solid white before encoding.
- `quality`, when supplied, must be from `0` to `1`; browsers apply it to lossy JPEG/WebP encoding and ignore it for PNG.
- The renderer removes descendant Konva `Transformer` nodes and disables stroke/shadow on nodes named `artboard-background`. It does not mutate the input group.
- The result reports the actual encoder MIME type. If a browser falls back to PNG for an unsupported requested type, `format`/`mimeType` report PNG and `usedFallback` is `true`. An empty Blob MIME type is treated as PNG, following canvas encoding fallback behavior.
- Encoding is asynchronous via `HTMLCanvasElement.toBlob`. Missing support, a null encoding result, or an unexpected MIME type rejects the Promise. Temporary Konva nodes and the detached container are destroyed/cleared in `finally` on success or failure.
- This API requires a browser DOM and performs no network requests. It does not download the Blob or render video/server-side.
