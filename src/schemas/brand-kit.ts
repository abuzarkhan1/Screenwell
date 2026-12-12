import { z } from 'zod'
import { TEXT_FONT_FAMILIES } from './project'

const BrandColorSchema = z.string().regex(/^#(?:[\da-f]{3}|[\da-f]{6})$/i)
const BrandLogoSchema = z.object({
  id: z.string().min(1).max(256),
  name: z.string().min(1).max(255),
  kind: z.literal('logo'),
  mime: z.enum(['image/png', 'image/jpeg', 'image/webp']),
  width: z.number().int().min(1).max(8_192),
  height: z.number().int().min(1).max(8_192),
  blob: z.instanceof(Blob).refine((blob) => blob.size > 0 && blob.size <= 25 * 1024 * 1024),
  createdAt: z.string().datetime(),
}).strict().superRefine((asset, context) => {
  if (asset.width * asset.height > 48_000_000) {
    context.addIssue({ code: z.ZodIssueCode.custom, message: 'Logo images must stay below 48 megapixels.', path: ['width'] })
  }
  if (asset.blob.type && asset.blob.type.toLowerCase() !== asset.mime) {
    context.addIssue({ code: z.ZodIssueCode.custom, message: 'The logo file type does not match its metadata.', path: ['mime'] })
  }
})

const LogoPlacementSchema = z.object({
  xRatio: z.number().finite().min(0).max(1),
  yRatio: z.number().finite().min(0).max(1),
  widthRatio: z.number().finite().min(0.000001).max(65_536),
  heightRatio: z.number().finite().min(0.000001).max(65_536),
  rotation: z.number().finite().min(-360).max(360),
}).strict()

export const BrandKitSchema = z.object({
  formatVersion: z.literal(1),
  id: z.string().min(1).max(256),
  name: z.string().trim().min(1).max(80),
  createdAt: z.string().datetime(),
  colors: z.object({
    primary: BrandColorSchema,
    secondary: BrandColorSchema,
    background: BrandColorSchema,
    foreground: BrandColorSchema,
  }).strict(),
  fontFamily: z.enum(TEXT_FONT_FAMILIES),
  logoAsset: BrandLogoSchema.nullable(),
  logoPlacement: LogoPlacementSchema.nullable(),
}).strict().superRefine((kit, context) => {
  if (Boolean(kit.logoAsset) !== Boolean(kit.logoPlacement)) {
    context.addIssue({ code: z.ZodIssueCode.custom, message: 'A saved logo must include its composition placement.', path: ['logoPlacement'] })
  }
})

export type BrandKit = z.infer<typeof BrandKitSchema>
export type BrandKitSummary = Omit<BrandKit, 'logoAsset' | 'logoPlacement'> & { hasLogo: boolean }

export function toBrandKitSummary(kit: BrandKit): BrandKitSummary {
  return {
    formatVersion: kit.formatVersion,
    id: kit.id,
    name: kit.name,
    createdAt: kit.createdAt,
    colors: kit.colors,
    fontFamily: kit.fontFamily,
    hasLogo: kit.logoAsset !== null,
  }
}
