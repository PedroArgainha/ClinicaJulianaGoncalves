import { useEffect, useMemo, useState } from 'react';
import { cn } from '@/lib/utils';

const TONES: [string, string][] = [
  ['#e9dcc3', '#d3bb8f'],
  ['#efe4cf', '#c9ad7b'],
  ['#e3d5ba', '#b99a66'],
];

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

function wrap(text: string, max: number): string[] {
  const lines: string[] = [];
  let line = '';
  for (const word of text.split(/\s+/)) {
    if ((line + ' ' + word).trim().length > max && line) {
      lines.push(line);
      line = word;
    } else {
      line = (line + ' ' + word).trim();
    }
  }
  if (line) lines.push(line);
  return lines.slice(0, 4);
}

/** Bloco bege com a legenda, usado enquanto a fotografia real não existe. */
function placeholder(label: string): string {
  const tone = TONES[[...label].reduce((sum, ch) => sum + ch.charCodeAt(0), 0) % TONES.length];
  const lines = wrap(label, 16);
  const startY = 200 - ((lines.length - 1) * 34) / 2;
  const text = lines
    .map(
      (l, i) =>
        `<text x="200" y="${startY + i * 34}" text-anchor="middle" font-family="Georgia, serif" font-style="italic" font-size="27" fill="#4a3718">${esc(l)}</text>`,
    )
    .join('');
  const svg =
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 400">` +
    `<defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${tone[0]}"/><stop offset="1" stop-color="${tone[1]}"/></linearGradient></defs>` +
    `<rect width="400" height="400" fill="url(#g)"/>` +
    `<rect x="16" y="16" width="368" height="368" fill="none" stroke="#7d5e2f" stroke-opacity=".4"/>` +
    text +
    `</svg>`;
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

type PhotoProps = Omit<React.ComponentProps<'img'>, 'src' | 'alt'> & {
  src?: string | null;
  alt: string;
  /** Legenda do bloco que aparece quando a fotografia não existe. */
  label?: string;
};

function isLocalImage(src: string | null | undefined): src is string {
  if (!src) return false;
  try {
    return new URL(src, window.location.href).origin === window.location.origin;
  } catch {
    return false;
  }
}

export function Photo({ src, alt, label, className, ...rest }: PhotoProps) {
  const [failed, setFailed] = useState(false);
  useEffect(() => setFailed(false), [src]);

  const fallback = useMemo(() => placeholder(label ?? alt), [label, alt]);
  const usingFallback = failed || !isLocalImage(src);

  return (
    <img
      src={usingFallback ? fallback : src}
      alt={usingFallback ? '' : alt}
      onError={() => setFailed(true)}
      loading="lazy"
      className={cn('object-cover', className)}
      {...rest}
    />
  );
}
