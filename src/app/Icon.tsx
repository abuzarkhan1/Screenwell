import type { ReactNode } from "react";

type IconName =
  | "undo"
  | "redo"
  | "upload"
  | "image"
  | "video"
  | "layers"
  | "minus"
  | "plus"
  | "fit"
  | "grid"
  | "close"
  | "arrow"
  | "chevron"
  | "download"
  | "copy"
  | "edit"
  | "duplicate"
  | "trash"
  | "eye"
  | "eyeOff"
  | "up"
  | "down"
  | "phone"
  | "tablet"
  | "watch"
  | "browser"
  | "laptop"
  | "desktop"
  | "background"
  | "type"
  | "shape"
  | "slide"
  | "mockup"
  | "expand"
  | "search"
  | "zoomIn"
  | "tilt"
  | "sliders"
  | "cursor"
  | "diamonds"
  | "more"
  | "music"
  | "command"
  | "bolt"
  | "moon"
  | "sun"
  | "gauge"
  | "shuffle";

const paths: Record<IconName, ReactNode> = {
  undo: (
    <>
      <path d="M9 14 4 9l5-5" />
      <path d="M4.5 9H14a6 6 0 0 1 0 12h-2" />
    </>
  ),
  redo: (
    <>
      <path d="m15 14 5-5-5-5" />
      <path d="M19.5 9H10a6 6 0 0 0 0 12h2" />
    </>
  ),
  upload: (
    <>
      <path d="M12 16V4" />
      <path d="m7 9 5-5 5 5" />
      <path d="M5 15v4h14v-4" />
    </>
  ),
  image: (
    <>
      <rect x="3" y="4" width="18" height="16" rx="2" />
      <circle cx="8.5" cy="9" r="1.5" />
      <path d="m21 15-5-5L5 20" />
    </>
  ),
  video: (
    <>
      <rect x="3" y="6" width="13" height="12" rx="2" />
      <path d="m16 10 5-3v10l-5-3" />
      <path d="m8 10 4 2-4 2z" />
    </>
  ),
  layers: (
    <>
      <path d="m12 3 9 5-9 5-9-5 9-5Z" />
      <path d="m3 12 9 5 9-5" />
      <path d="m3 16 9 5 9-5" />
    </>
  ),
  minus: <path d="M5 12h14" />,
  plus: (
    <>
      <path d="M12 5v14" />
      <path d="M5 12h14" />
    </>
  ),
  fit: (
    <>
      <path d="M8 3H5a2 2 0 0 0-2 2v3" />
      <path d="M16 3h3a2 2 0 0 1 2 2v3" />
      <path d="M21 16v3a2 2 0 0 1-2 2h-3" />
      <path d="M3 16v3a2 2 0 0 0 2 2h3" />
    </>
  ),
  grid: (
    <>
      <rect
        x="3.2"
        y="3.2"
        width="7.4"
        height="7.4"
        rx="1.8"
        fill="currentColor"
        stroke="none"
      />
      <rect
        x="13.4"
        y="3.2"
        width="7.4"
        height="7.4"
        rx="1.8"
        fill="currentColor"
        stroke="none"
      />
      <rect
        x="3.2"
        y="13.4"
        width="7.4"
        height="7.4"
        rx="1.8"
        fill="currentColor"
        stroke="none"
      />
      <rect
        x="13.4"
        y="13.4"
        width="7.4"
        height="7.4"
        rx="1.8"
        fill="currentColor"
        stroke="none"
      />
    </>
  ),
  close: (
    <>
      <path d="m18 6-12 12" />
      <path d="m6 6 12 12" />
    </>
  ),
  arrow: (
    <>
      <path d="M5 12h14" />
      <path d="m13 6 6 6-6 6" />
    </>
  ),
  chevron: <path d="m15 6-6 6 6 6" />,
  download: (
    <>
      <path d="M12 4v11" />
      <path d="m7 10 5 5 5-5" />
      <path d="M5 20h14" />
    </>
  ),
  edit: (
    <>
      <path d="m15 5 4 4" />
      <path d="m4 20 4.5-1 10-10a2.1 2.1 0 0 0-3-3l-10 10L4 20Z" />
    </>
  ),
  duplicate: (
    <>
      <rect x="8" y="8" width="12" height="12" rx="2" />
      <path d="M16 8V5a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h3" />
    </>
  ),
  trash: (
    <>
      <path d="M4 7h16" />
      <path d="M10 11v6M14 11v6" />
      <path d="m5 7 1 13h12l1-13M9 7V4h6v3" />
    </>
  ),
  eye: (
    <>
      <path d="M2 12s3.6-6 10-6 10 6 10 6-3.6 6-10 6S2 12 2 12Z" />
      <circle cx="12" cy="12" r="2.5" />
    </>
  ),
  eyeOff: (
    <>
      <path d="m3 3 18 18" />
      <path d="M10.6 6.1A10.5 10.5 0 0 1 12 6c6.4 0 10 6 10 6a16 16 0 0 1-3 3.7" />
      <path d="M6.2 6.2C3.5 8 2 12 2 12s3.6 6 10 6c1.3 0 2.5-.3 3.5-.7" />
      <path d="M10 10a2.8 2.8 0 0 0 4 4" />
    </>
  ),
  up: (
    <>
      <path d="m6 14 6-6 6 6" />
    </>
  ),
  down: (
    <>
      <path d="m6 10 6 6 6-6" />
    </>
  ),
  phone: (
    <>
      <rect x="6" y="2" width="12" height="20" rx="3" />
      <path d="M10 18h4" />
    </>
  ),
  tablet: (
    <>
      <rect x="3" y="2" width="18" height="20" rx="3" />
      <path d="M11 18h2" />
    </>
  ),
  watch: (
    <>
      <rect x="5" y="6" width="14" height="12" rx="4" />
      <path d="M9 6V3h6v3M9 18v3h6v-3M19 10h2v4h-2" />
    </>
  ),
  browser: (
    <>
      <rect x="2.5" y="4" width="19" height="16" rx="2" />
      <path d="M2.5 9h19" />
      <circle cx="6" cy="6.5" r=".5" />
      <circle cx="9" cy="6.5" r=".5" />
    </>
  ),
  laptop: (
    <>
      <rect x="4" y="3" width="16" height="12" rx="1.5" />
      <path d="M2 19h20l-2-4H4l-2 4Z" />
    </>
  ),
  desktop: (
    <>
      <rect x="3" y="3" width="18" height="13" rx="2" />
      <path d="M12 16v4M8 21h8" />
    </>
  ),
  background: (
    <>
      <rect x="3" y="3" width="18" height="18" rx="3" />
      <path d="M7 17 12 7l5 10" />
      <path d="M9 13h6" />
    </>
  ),
  type: (
    <>
      <path d="M4 6V4h16v2" />
      <path d="M12 4v16" />
      <path d="M8 20h8" />
    </>
  ),
  shape: (
    <>
      <rect x="3.5" y="4" width="8" height="8" rx="1.5" />
      <circle cx="16.5" cy="15.5" r="4" />
      <path d="m6 20 4-4" />
    </>
  ),
  slide: (
    <>
      <path d="M8 4.5H6.5a2 2 0 0 0-2 2V8M16 4.5h1.5a2 2 0 0 1 2 2V8M19.5 16v1.5a2 2 0 0 1-2 2H16M8 19.5H6.5a2 2 0 0 1-2-2V16" />
      <path d="M12 9v6M10.7 10.4 12 9" />
    </>
  ),
  mockup: (
    <>
      <rect
        x="2.6"
        y="4.2"
        width="13"
        height="10.4"
        rx="2"
        fill="currentColor"
        stroke="none"
      />
      <rect
        x="4.8"
        y="6.4"
        width="7.2"
        height="1.6"
        rx=".8"
        fill="#fff"
        opacity=".92"
        stroke="none"
      />
      <rect
        x="4.8"
        y="9.4"
        width="4"
        height="1.4"
        rx=".7"
        fill="#fff"
        opacity=".55"
        stroke="none"
      />
      <rect x="14.6" y="7.4" width="6.8" height="12" rx="2" fill="#fff" />
      <path d="M16.8 16.8h2.4" />
    </>
  ),
  expand: (
    <>
      <path d="M14 4h6v6" />
      <path d="m20 4-6 6" />
      <path d="M10 20H4v-6" />
      <path d="m4 20 6-6" />
    </>
  ),
  search: (
    <>
      <circle cx="10.5" cy="10.5" r="6.5" />
      <path d="m15.4 15.4 4.6 4.6" />
    </>
  ),
  zoomIn: (
    <>
      <circle cx="10.6" cy="10.6" r="6.8" />
      <path d="m15.6 15.6 4.4 4.4" />
      <path d="M10.6 7.7v5.8M7.7 10.6h5.8" />
    </>
  ),
  tilt: (
    <>
      <circle cx="12" cy="12" r="8.3" />
      <path d="M12 3.7c2.6 2.4 3.9 5.2 3.9 8.3S14.6 18 12 20.3C9.4 18 8.1 15 8.1 12s1.3-5.9 3.9-8.3Z" />
      <path d="M3.7 12h16.6" />
    </>
  ),
  sliders: (
    <>
      <path d="M4 8h8M18 8h2M4 16h2M12 16h8" />
      <circle cx="15" cy="8" r="2.2" />
      <circle cx="9" cy="16" r="2.2" />
    </>
  ),
  cursor: (
    <path
      fill="currentColor"
      stroke="none"
      d="M6 3.2c-.7-.4-1.5.3-1.3 1.1l3.3 15c.2.9 1.4 1 1.9.2l3.1-5.3c.1-.2.3-.3.5-.4l6.2-1.6c.9-.2 1.1-1.4.3-1.9L6 3.2Z"
    />
  ),
  copy: (
    <>
      <rect x="9" y="9" width="11" height="11" rx="2.5" />
      <path d="M15 9V6.5A2.5 2.5 0 0 0 12.5 4h-6A2.5 2.5 0 0 0 4 6.5v6A2.5 2.5 0 0 0 6.5 15H9" />
    </>
  ),
  music: (
    <>
      <path d="M9 17V6.5l10-2V15" />
      <circle cx="6.5" cy="17.5" r="2.5" />
      <circle cx="16.5" cy="15.5" r="2.5" />
    </>
  ),
  more: (
    <>
      <circle cx="5" cy="12" r="1.5" fill="currentColor" stroke="none" />
      <circle cx="12" cy="12" r="1.5" fill="currentColor" stroke="none" />
      <circle cx="19" cy="12" r="1.5" fill="currentColor" stroke="none" />
    </>
  ),
  diamonds: (
    <>
      <path d="M13 5.5 18.5 12 13 18.5 7.5 12 13 5.5Z" />
      <path d="M5 7.5 1.8 12 5 16.5" />
      <path d="m20.5 8.5 2.7 3.5-2.7 3.5" />
    </>
  ),
  command: (
    <>
      <path d="M9 7.5v9a3 3 0 0 1-3 3 3 3 0 0 1-3-3v-2" />
      <path d="M15 16.5v-9a3 3 0 0 1 3-3 3 3 0 0 1 3 3v2" />
      <path d="M9 12h6" />
    </>
  ),
  bolt: (
    <path d="M13.5 3 5 13.5h5.2L8.8 21l8.6-10.7h-5.2L13.5 3Z" />
  ),
  moon: (
    <path d="M20 14.6A8.6 8.6 0 0 0 9.4 4 8.3 8.3 0 0 0 6 20 3.8 3.8 0 0 0 13.4 5c1.1 1 2.1 1.7 3.6 1.9A6.6 6.6 0 0 0 20 14.6Z" />
  ),
  sun: (
    <>
      <circle cx="12" cy="12" r="4.2" />
      <path d="M12 2.8v2M12 19.2v2M2.8 12h2M19.2 12h2M5.5 5.5l1.4 1.4M17.1 17.1l1.4 1.4M18.5 5.5l-1.4 1.4M6.9 17.1L5.5 18.5" />
    </>
  ),
  gauge: (
    <>
      <path d="M4.6 17.4A9 9 0 1 1 19.4 17.4" />
      <path d="M12 12.5 15.6 9.6" />
      <circle cx="12" cy="14.4" r="1.9" />
    </>
  ),
  shuffle: (
    <>
      <path d="m16 3 4 4-4 4" />
      <path d="M4 7h2.5a4 4 0 0 1 3.2 1.6l4.6 6.8a4 4 0 0 0 3.2 1.6H20" />
      <path d="m16 13 4 4-4 4" />
      <path d="M4 17h2.5a4 4 0 0 0 2.2-.7M13.3 7.7a4 4 0 0 1 3.2-1.6H20" />
    </>
  ),
};

export function Icon({
  name,
  size = 18,
  className,
  strokeWidth = 1.7,
}: {
  name: IconName;
  size?: number;
  className?: string;
  strokeWidth?: number;
}) {
  return (
    <svg
      aria-hidden="true"
      className={className}
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {paths[name]}
    </svg>
  );
}
