const MAX_BASE = 120;
const FALLBACK = 'pagefall-capture';

/** "Northwind — Pricing & Plans" → "northwind-pricing-plans" */
export function slugify(input: string, max = 60): string {
  return input
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, max)
    .replace(/-+$/g, '');
}

export function formatDate(d: Date): string {
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

export interface NameParts {
  host: string;
  title: string;
  date: Date;
}

/**
 * Expand `{host}`, `{title}` and `{date}` in a filename template. Values are slugified, characters that
 * Windows/macOS/Linux reject are removed, and the result is capped at 120 characters (before the extension).
 */
export function buildBaseName(template: string, parts: NameParts): string {
  const values: Record<string, string> = {
    host: slugify(parts.host),
    title: slugify(parts.title),
    date: formatDate(parts.date),
  };
  const expanded = template.replace(
    /\{(host|title|date)\}/g,
    (_, key: string) => values[key] ?? '',
  );
  const clean = expanded
    // eslint-disable-next-line no-control-regex
    .replace(/[<>:"/\\|?*\u0000-\u001f]/g, '')
    .replace(/\s+/g, '-')
    .replace(/-{2,}/g, '-')
    .replace(/^[-.\s]+|[-.\s]+$/g, '')
    .slice(0, MAX_BASE)
    .replace(/[-.\s]+$/g, '');
  return clean || FALLBACK;
}

export const EXTENSIONS = { png: 'png', jpeg: 'jpg', pdf: 'pdf' } as const;

/** What the user typed in the file-name box → a safe base name. */
export function sanitizeBaseName(input: string): string {
  return buildBaseName(input.replace(/\.(png|jpe?g|pdf)$/i, '').replace(/[{}]/g, ''), {
    host: '',
    title: '',
    date: new Date(0),
  });
}
