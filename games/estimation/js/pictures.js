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

// Ten-frames: two rows of five, and a second frame below for the level that goes past ten.
function frames(n, total) {
  let body = '';
  for (let i = 0; i < total; i++) {
    const x = (i % 5) * 20, y = Math.floor((i % 10) / 5) * 20 + Math.floor(i / 10) * 48;
    body += box(x, y, 20, 20, 2) + (i < n ? dot(x + 10, y + 10, 7) : '');
  }
  return picture(100, total > 10 ? 88 : 40, body);
}

// Where one, two or three dice sit: apart, and never in a straight row.
const SPOTS = { 1: [[0, 0]], 2: [[0, 0], [115, 115]], 3: [[57.5, 0], [0, 115], [115, 115]] };

// A fixed jumble of dots that fills whatever shape the stage is, to wipe the picture just seen.
export function maskSvg() {
  let body = '';
  for (let i = 0; i < 80; i++) {
    const column = i % 10, row = Math.floor(i / 10);
    body += dot(column * 20 + 10 + ((i * 37) % 13) - 6, row * 20 + 10 + ((i * 53) % 11) - 5, 5 + ((i * 7) % 4));
  }
  return '<svg class="es-mask" viewBox="0 0 200 160" preserveAspectRatio="xMidYMid slice" aria-hidden="true">' + body + '</svg>';
}

export function dotsSvg(q) {
  if (q.layout === 'frame') return frames(q.n, q.rung === 3 ? 20 : 10);
  const spots = SPOTS[q.dice.length], size = q.dice.length === 1 ? 100 : 215;
  return picture(size, size, q.dice.map((face, i) => {
    const [left, top] = spots[i];
    return box(left, top, 100, 100, 16) + PIPS[face].map(([x, y]) => dot(left + x, top + y, 10)).join('');
  }).join(''));
}
