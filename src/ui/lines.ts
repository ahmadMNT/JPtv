/** How many lines a text needs, worked out before it is drawn: lists give all their rows the same height. */

/** Lines a text takes in this width, breaking between words, or inside one that is wider than the line. */
export function wrappedLines(text: string, width: number, measure: (text: string) => number): number {
  let lines = 1;
  let used = 0;
  const space = measure(' ');
  for (const word of text.trim().split(/\s+/)) {
    const wide = measure(word);
    if (used && used + space + wide <= width) {
      used += space + wide;
      continue;
    }
    if (used) lines++;
    // What is left of a very long word shares its last line with the next one.
    const rows = Math.max(1, Math.ceil(wide / width));
    lines += rows - 1;
    used = wide - (rows - 1) * width;
  }
  return lines;
}

let canvas: CanvasRenderingContext2D | null | undefined;

/** The most lines any of these texts needs in the app's letters, at most `limit`. */
export function linesFor(texts: string[], width: number, size: number, weight: number, limit = 6): number {
  canvas = canvas ?? document.createElement('canvas').getContext('2d');
  const stage = document.getElementById('stage');
  if (!canvas || !stage) return limit;
  canvas.font = `${weight} ${size}px ${getComputedStyle(stage).fontFamily}`;
  // A little narrower than it is, in case the theme's letters are still loading.
  const room = width * 0.95;
  let most = 1;
  for (const text of texts) {
    most = Math.max(most, wrappedLines(text, room, (part) => canvas!.measureText(part).width));
    if (most >= limit) return limit;
  }
  return most;
}
