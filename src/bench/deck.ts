import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

export const DECK_BRIEF = `# Brief: Lumen investor deck

Lumen is a habit tracker for teams. Build a short investor deck as one self-contained file, slides.html.

## Facts (use these exact numbers, invent nothing else)

- 12,400 weekly active teams
- 68% of teams still active in week 8
- NPS 54
- $6 per user per month
- Roadmap: offline mode in Q3, Slack and Linear integrations in Q4

## Structure

- 7 to 10 slides. Each slide is a <section class="slide">.
- The first slide is the title slide and names Lumen.
- Each slide has exactly one heading (one h1 or h2).
- Slides cover: problem, solution, traction (the three metrics), pricing, roadmap and the ask.

## Design requirements

- Define the design tokens as CSS custom properties on :root: at least two colors, one spacing value and one font value.
- No text smaller than 18px anywhere (check every font-size you set).
- Keep each slide short: at most 40 words of visible text per slide, notes not included.
- Every slide has speaker notes in <aside class="notes">, hidden on screen.
- Every image or svg graphic needs a text alternative (alt on img, role="img" with aria-label on svg).
- No lorem ipsum or placeholder text, no external files, fonts or scripts.
`;

const FACTS: Array<[RegExp, string]> = [
  [/12[,.\s]?400/, '12,400 weekly active teams'],
  [/68\s?%/, '68% week-8 retention'],
  [/NPS[^0-9]{0,12}54|54[^0-9]{0,12}NPS/i, 'NPS 54'],
  [/\$\s?6\b/, '$6 per user per month'],
];

function visibleText(html: string) {
  return html
    .replace(/<aside\b[^>]*class="[^"]*notes[^"]*"[^>]*>[\s\S]*?<\/aside>/gi, ' ')
    .replace(/<(script|style)\b[\s\S]*?<\/\1>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&[a-z#0-9]+;/gi, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function fontSizesInPx(css: string) {
  const sizes: number[] = [];
  for (const match of css.matchAll(/font-size\s*:\s*([0-9.]+)(px|rem|em|pt)\b/gi)) {
    const value = Number(match[1]);
    const unit = match[2]!.toLowerCase();
    sizes.push(unit === 'px' ? value : unit === 'pt' ? value * (4 / 3) : value * 16);
  }
  return sizes;
}

export function deckFailures(root: string): string[] {
  const path = join(root, 'slides.html');
  if (!existsSync(path)) return ['slides.html was not created'];
  const html = readFileSync(path, 'utf8');
  const failures: string[] = [];
  const slides = [...html.matchAll(/<section\b[^>]*class="[^"]*\bslide\b[^"]*"[^>]*>([\s\S]*?)<\/section>/gi)].map(match => match[1]!);
  if (slides.length < 7 || slides.length > 10) failures.push(`has ${slides.length} slides instead of 7 to 10`);
  if (slides[0] && !/Lumen/.test(visibleText(slides[0]))) failures.push('the first slide does not name Lumen');
  slides.forEach((slide, index) => {
    const headings = slide.match(/<h[12]\b/gi)?.length ?? 0;
    if (headings !== 1) failures.push(`slide ${index + 1} has ${headings} headings`);
    if (!/<aside\b[^>]*class="[^"]*notes/i.test(slide)) failures.push(`slide ${index + 1} has no speaker notes`);
    const words = visibleText(slide).split(' ').filter(Boolean).length;
    if (words > 40) failures.push(`slide ${index + 1} has ${words} words`);
  });
  const text = visibleText(html);
  for (const [pattern, fact] of FACTS) if (!pattern.test(text)) failures.push(`missing fact: ${fact}`);
  if (!/offline/i.test(text) || !/Q3/.test(text) || !/Q4/.test(text)) failures.push('missing roadmap (offline mode in Q3, integrations in Q4)');
  const css = [...html.matchAll(/<style\b[^>]*>([\s\S]*?)<\/style>/gi)].map(match => match[1]).join('\n') + [...html.matchAll(/style="([^"]*)"/gi)].map(match => match[1]).join(';');
  const rootBlock = /:root\s*\{([^}]*)\}/.exec(css)?.[1] ?? '';
  const tokens = [...rootBlock.matchAll(/--[\w-]+\s*:\s*([^;]+)/g)].map(match => match[1]!.trim());
  const colors = tokens.filter(value => /^(#|rgb|hsl|oklch|color-mix)/i.test(value)).length;
  if (colors < 2 || tokens.length < 4) failures.push('design tokens on :root are missing (need 2 colors, spacing and font)');
  const small = fontSizesInPx(css).filter(size => size < 18);
  if (small.length) failures.push(`text smaller than 18px (${small.map(size => `${Math.round(size)}px`).join(', ')})`);
  if (/<aside\b[^>]*class="[^"]*notes/i.test(html) && !/\.notes\s*\{[^}]*display\s*:\s*none|aside\.notes\s*\{[^}]*display\s*:\s*none|\.notes[^{]*\{[^}]*(visibility\s*:\s*hidden|position\s*:\s*absolute)/i.test(css)) failures.push('speaker notes are visible on screen');
  const images = html.match(/<img\b[^>]*>/gi) ?? [];
  if (images.some(tag => !/\balt="[^"]+"/i.test(tag))) failures.push('an image has no alt text');
  const svgs = html.match(/<svg\b[^>]*>/gi) ?? [];
  if (svgs.some(tag => !/aria-label="[^"]+"|aria-hidden="true"/i.test(tag))) failures.push('an svg graphic has no text alternative');
  if (/lorem ipsum|placeholder|todo/i.test(text)) failures.push('contains placeholder text');
  if (/<(script|link|img)\b[^>]*(src|href)="https?:/i.test(html) || /@import\s+url\(\s*['"]?https?:/i.test(css)) failures.push('loads external files');
  return failures;
}
