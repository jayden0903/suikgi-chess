// 직접 그린 선 아이콘(24px 그리드, currentColor). OS별로 모양이 달라지는 이모지 대신 사용.
import type { SVGProps } from 'react';

type P = SVGProps<SVGSVGElement> & { size?: number };

function I({ size = 22, children, ...rest }: P & { children: React.ReactNode }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.9}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
      {...rest}
    >
      {children}
    </svg>
  );
}

export const IconPlay = (p: P) => (
  <I {...p}>
    <path d="M8 20h9M9 20l1-6M15 20l-1-6" />
    <path d="M7.5 14h9c0-2.6-1.2-4.2-2.7-5.2 1-.9 1.2-2.4.4-3.5-1-1.4-3-1.6-4.3-.4-.9.8-1.1 2.2-.5 3.2-1.4.9-1.9 3.1-1.9 5.9z" />
  </I>
);
export const IconReview = (p: P) => (
  <I {...p}>
    <circle cx="10.5" cy="10.5" r="6.5" />
    <path d="M15.5 15.5L20 20" />
    <path d="M7.5 12l2-2.5 2 1.5 2-3" />
  </I>
);
export const IconPuzzle = (p: P) => (
  <I {...p}>
    <path d="M5 8h3.2a2 2 0 1 1 3.6 0H15v3.2a2 2 0 1 1 0 3.6V19h-3.6a2 2 0 1 0-3.6 0H5v-4.2a2 2 0 1 0 0-3.6z" />
  </I>
);
export const IconStats = (p: P) => (
  <I {...p}>
    <path d="M4 20V4" />
    <path d="M4 20h16" />
    <path d="M7.5 15l3.5-4 3 2.5L19 8" />
  </I>
);
export const IconSettings = (p: P) => (
  <I {...p}>
    <circle cx="12" cy="12" r="3" />
    <path d="M10.3 3.5h3.4l.5 2.4 1.7 1 2.3-.8 1.7 2.9-1.8 1.6v2l1.8 1.6-1.7 2.9-2.3-.8-1.7 1-.5 2.4h-3.4l-.5-2.4-1.7-1-2.3.8-1.7-2.9 1.8-1.6v-2L3.9 9l1.7-2.9 2.3.8 1.7-1z" />
  </I>
);
export const IconFlag = (p: P) => (
  <I {...p}>
    <path d="M6 21V4" />
    <path d="M6 4.5c4-2 6 1.6 11 0v8c-5 1.6-7-2-11 0" />
  </I>
);
export const IconUndo = (p: P) => (
  <I {...p}>
    <path d="M9 7L4.5 11.5 9 16" />
    <path d="M5 11.5h9a5 5 0 0 1 0 10h-2" />
  </I>
);
export const IconBulb = (p: P) => (
  <I {...p}>
    <path d="M9.5 18h5M10 21h4" />
    <path d="M12 3a6 6 0 0 0-3.6 10.8c.7.6 1.1 1.4 1.1 2.2h5c0-.8.4-1.6 1.1-2.2A6 6 0 0 0 12 3z" />
  </I>
);
export const IconFlip = (p: P) => (
  <I {...p}>
    <path d="M7 4v15M7 19l-3-3M7 19l3-3" />
    <path d="M17 20V5M17 5l-3 3M17 5l3 3" />
  </I>
);
export const IconFirst = (p: P) => (
  <I {...p}>
    <path d="M6 5v14M18 6l-7 6 7 6" />
  </I>
);
export const IconPrev = (p: P) => (
  <I {...p}>
    <path d="M15 5l-7 7 7 7" />
  </I>
);
export const IconNext = (p: P) => (
  <I {...p}>
    <path d="M9 5l7 7-7 7" />
  </I>
);
export const IconLast = (p: P) => (
  <I {...p}>
    <path d="M18 5v14M6 6l7 6-7 6" />
  </I>
);
export const IconRetry = (p: P) => (
  <I {...p}>
    <path d="M4 12a8 8 0 1 0 2.4-5.7" />
    <path d="M4 4v5h5" />
  </I>
);
export const IconLine = (p: P) => (
  <I {...p}>
    <path d="M7 5l11 7-11 7z" />
  </I>
);
export const IconClose = (p: P) => (
  <I {...p}>
    <path d="M6 6l12 12M18 6L6 18" />
  </I>
);
export const IconTrash = (p: P) => (
  <I {...p}>
    <path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3" />
  </I>
);
export const IconDownload = (p: P) => (
  <I {...p}>
    <path d="M12 4v11M7 10l5 5 5-5M5 20h14" />
  </I>
);
export const IconImport = (p: P) => (
  <I {...p}>
    <path d="M12 15V4M7 9l5-5 5 5M5 20h14" />
  </I>
);
export const IconShare = (p: P) => (
  <I {...p}>
    <path d="M12 15V3M8 7l4-4 4 4" />
    <path d="M6 11H5v10h14V11h-1" />
  </I>
);
export const IconArrow = (p: P) => (
  <I {...p}>
    <path d="M5 12h14M13 6l6 6-6 6" />
  </I>
);
export const IconClock = (p: P) => (
  <I {...p}>
    <circle cx="12" cy="13" r="8" />
    <path d="M12 9v4l2.5 2M9 2h6" />
  </I>
);
export const IconSpark = (p: P) => (
  <I {...p}>
    <path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8z" />
  </I>
);
export const IconPlayFill = (p: P) => (
  <I {...p} fill="currentColor" stroke="none">
    <path d="M8 5.5v13a1 1 0 0 0 1.5.86l10.6-6.5a1 1 0 0 0 0-1.72L9.5 4.64A1 1 0 0 0 8 5.5z" />
  </I>
);
export const IconPause = (p: P) => (
  <I {...p} fill="currentColor" stroke="none">
    <rect x="6.5" y="5" width="4" height="14" rx="1.2" />
    <rect x="13.5" y="5" width="4" height="14" rx="1.2" />
  </I>
);
export const IconAnalysis = (p: P) => (
  <I {...p}>
    <rect x="4" y="4" width="16" height="16" rx="2" />
    <path d="M4 12h16M12 4v16" opacity=".35" />
    <path d="M7 16l3.5-4 2.5 2 4-5" />
  </I>
);
export const IconCopy = (p: P) => (
  <I {...p}>
    <rect x="8" y="8" width="12" height="12" rx="2" />
    <path d="M16 8V5a1 1 0 0 0-1-1H5a1 1 0 0 0-1 1v10a1 1 0 0 0 1 1h3" />
  </I>
);
export const IconMore = (p: P) => (
  <I {...p}>
    <circle cx="5.5" cy="12" r="1.2" fill="currentColor" />
    <circle cx="12" cy="12" r="1.2" fill="currentColor" />
    <circle cx="18.5" cy="12" r="1.2" fill="currentColor" />
  </I>
);
export const IconBook = (p: P) => (
  <I {...p}>
    <path d="M4 5.5c2.7-1.2 5.3-1.1 8 .6 2.7-1.7 5.3-1.8 8-.6v13c-2.7-1.2-5.3-1.1-8 .6-2.7-1.7-5.3-1.8-8-.6z" />
    <path d="M12 6.1v13" />
  </I>
);
export const IconCheck = (p: P) => (
  <I {...p}>
    <path d="M5 12.5l4.2 4L19 7" />
  </I>
);
export const IconUser = (p: P) => (
  <I {...p}>
    <circle cx="12" cy="8.2" r="3.7" />
    <path d="M4.8 20c.6-3.9 3.6-6.2 7.2-6.2s6.6 2.3 7.2 6.2" />
  </I>
);
