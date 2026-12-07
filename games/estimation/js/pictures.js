// Dot pictures for How many?, as SVG strings. No numbers or labels in the markup: the picture must not give the count away.

const PIPS = {
  1: [[50, 50]],
  2: [[25, 25], [75, 75]],
  3: [[25, 25], [50, 50], [75, 75]],
  4: [[25, 25], [75, 25], [25, 75], [75, 75]],
  5: [[25, 25], [75, 25], [50, 50], [25, 75], [75, 75]],
  6: [[28, 22], [72, 22], [28, 50], [72, 50], [28, 78], [72, 78]],
};

const dot = (x, y, r) => '<circle cx="' + x + '" cy="' + y + '" r="' + r + '"/>';
const box = (x, y, w, h, round) => '<rect x="' + x + '" y="' + y + '" width="' + w + '" height="' + h + '" rx="' + round + '"/>';
const picture = (w, h, body) => '<svg class="es-dots" viewBox="-2 -2 ' + (w + 4) + ' ' + (h + 4) + '" aria-hidden="true">' + body + '</svg>';

// Ten-frames (two rows of five) and bars (a row of ten with a gap after five). Over ten starts a second one.
function boxes(n, columns) {
  const total = n > 10 ? 20 : 10;
  let body = '', width = 0, height = 0;
  for (let i = 0; i < total; i++) {
    const inTen = i % 10, column = inTen % columns, row = Math.floor(inTen / columns);
    const x = column * 20 + (columns === 10 && column >= 5 ? 8 : 0);
    const y = row * 20 + Math.floor(i / 10) * (columns === 10 ? 28 : 48);
    body += box(x, y, 20, 20, 2) + (i < n ? dot(x + 10, y + 10, 7) : '');
    width = Math.max(width, x + 20);
    height = Math.max(height, y + 20);
  }
  return picture(width, height, body);
}

// In a group, 3 is a triangle and 2 leans across its corner's diagonal, so two groups never make one long row.
function groupPips({ size, spot }) {
  if (size === 3) return [[50, 25], [25, 75], [75, 75]];
  if (size === 2 && (spot === 0 || spot === 3)) return [[75, 25], [25, 75]];
  return PIPS[size];
}

export function dotsSvg(q) {
  if (q.layout === 'frame') return boxes(q.n, 5);
  if (q.layout === 'bar') return boxes(q.n, 10);
  if (q.layout === 'dice') return picture(100, 100, box(0, 0, 100, 100, 16) + PIPS[q.n].map(([x, y]) => dot(x, y, 10)).join(''));
  return picture(100, 100, q.groups.map((g) => {
    const left = (g.spot % 2) * 50 + 5 + g.dx, top = Math.floor(g.spot / 2) * 50 + 5 + g.dy;
    return groupPips(g).map(([x, y]) => dot(left + x * 0.4, top + y * 0.4, 4.5)).join('');
  }).join(''));
}
