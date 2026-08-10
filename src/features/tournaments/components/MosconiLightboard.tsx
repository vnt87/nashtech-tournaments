import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

type PatternCell = '0' | '1' | '2' | '3';

const DEFAULT_COLORS = {
  background: '#020617',
  textDim: '#334155',
  textBright: '#cbd5e1',
};

const DRAW_OPACITY: Record<PatternCell, number> = { '0': 0, '1': 0.45, '2': 0.72, '3': 1 };
const CHAR_HEIGHT = 7;

/** The 5x7 font only supports basic Latin characters, so strip accents for its display text. */
export function sanitizeLightboardText(value: string) {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[Đđ]/g, (character) => (character === 'Đ' ? 'D' : 'd'));
}

const FONT_5X7: Record<string, string[]> = {
  ' ': ['.....', '.....', '.....', '.....', '.....', '.....', '.....'],
  A: ['.###.', '#...#', '#...#', '#####', '#...#', '#...#', '#...#'],
  B: ['####.', '#...#', '#...#', '####.', '#...#', '#...#', '####.'],
  C: ['.####', '#....', '#....', '#....', '#....', '#....', '.####'],
  D: ['####.', '#...#', '#...#', '#...#', '#...#', '#...#', '####.'],
  E: ['#####', '#....', '#....', '####.', '#....', '#....', '#####'],
  F: ['#####', '#....', '#....', '####.', '#....', '#....', '#....'],
  G: ['.####', '#....', '#....', '#..##', '#...#', '#...#', '.####'],
  H: ['#...#', '#...#', '#...#', '#####', '#...#', '#...#', '#...#'],
  I: ['#####', '..#..', '..#..', '..#..', '..#..', '..#..', '#####'],
  J: ['..###', '...#.', '...#.', '...#.', '#..#.', '#..#.', '.##..'],
  K: ['#...#', '#..#.', '#.#..', '##...', '#.#..', '#..#.', '#...#'],
  L: ['#....', '#....', '#....', '#....', '#....', '#....', '#####'],
  M: ['#...#', '##.##', '#.#.#', '#...#', '#...#', '#...#', '#...#'],
  N: ['#...#', '##..#', '#.#.#', '#..##', '#...#', '#...#', '#...#'],
  O: ['.###.', '#...#', '#...#', '#...#', '#...#', '#...#', '.###.'],
  P: ['####.', '#...#', '#...#', '####.', '#....', '#....', '#....'],
  Q: ['.###.', '#...#', '#...#', '#...#', '#.#.#', '#..#.', '.##.#'],
  R: ['####.', '#...#', '#...#', '####.', '#.#..', '#..#.', '#...#'],
  S: ['.####', '#....', '#....', '.###.', '....#', '....#', '####.'],
  T: ['#####', '..#..', '..#..', '..#..', '..#..', '..#..', '..#..'],
  U: ['#...#', '#...#', '#...#', '#...#', '#...#', '#...#', '.###.'],
  V: ['#...#', '#...#', '#...#', '#...#', '#...#', '.#.#.', '..#..'],
  W: ['#...#', '#...#', '#...#', '#.#.#', '#.#.#', '##.##', '#...#'],
  X: ['#...#', '#...#', '.#.#.', '..#..', '.#.#.', '#...#', '#...#'],
  Y: ['#...#', '#...#', '.#.#.', '..#..', '..#..', '..#..', '..#..'],
  Z: ['#####', '....#', '...#.', '..#..', '.#...', '#....', '#####'],
  '0': ['.###.', '#...#', '#..##', '#.#.#', '##..#', '#...#', '.###.'],
  '1': ['..#..', '.##..', '..#..', '..#..', '..#..', '..#..', '.###.'],
  '2': ['.###.', '#...#', '....#', '...#.', '..#..', '.#...', '#####'],
  '3': ['####.', '....#', '....#', '.###.', '....#', '....#', '####.'],
  '4': ['...#.', '..##.', '.#.#.', '#..#.', '#####', '...#.', '...#.'],
  '5': ['#####', '#....', '####.', '....#', '....#', '#...#', '.###.'],
  '6': ['..##.', '.#...', '#....', '####.', '#...#', '#...#', '.###.'],
  '7': ['#####', '....#', '...#.', '..#..', '.#...', '.#...', '.#...'],
  '8': ['.###.', '#...#', '#...#', '.###.', '#...#', '#...#', '.###.'],
  '9': ['.###.', '#...#', '#...#', '.####', '....#', '...#.', '.##..'],
  '!': ['..#..', '..#..', '..#..', '..#..', '..#..', '.....', '..#..'],
  '?': ['.###.', '#...#', '....#', '...#.', '..#..', '.....', '..#..'],
  '.': ['.....', '.....', '.....', '.....', '.....', '.....', '..#..'],
  ',': ['.....', '.....', '.....', '.....', '.....', '..#..', '.#...'],
  '-': ['.....', '.....', '.....', '#####', '.....', '.....', '.....'],
};

function buildMessageColumns(text: string): boolean[][] {
  const columns: boolean[][] = [];
  for (const char of text.toUpperCase()) {
    const glyph = FONT_5X7[char] ?? FONT_5X7[' '];
    for (let column = 0; column < glyph[0].length; column++) {
      columns.push(Array.from({ length: CHAR_HEIGHT }, (_, row) => glyph[row][column] === '#'));
    }
    columns.push(new Array(CHAR_HEIGHT).fill(false));
  }
  return columns;
}

function makeGrid(rows: number, cols: number): PatternCell[][] {
  return Array.from({ length: rows }, () => Array.from({ length: cols }, () => '0' as PatternCell));
}

function resizeGrid(grid: PatternCell[][], rows: number, cols: number) {
  const next = makeGrid(rows, cols);
  for (let row = 0; row < Math.min(rows, grid.length); row++) {
    for (let column = 0; column < Math.min(cols, grid[row]?.length ?? 0); column++) next[row][column] = grid[row][column];
  }
  return next;
}

export function MosconiLightboard({ name, scoreText, live = false }: { name: string; scoreText: string; live?: boolean }) {
  const rows = 10;
  const gap = 2;
  const lightSize = 5;
  const updateInterval = 150;
  const text = `${sanitizeLightboardText(name)}  -  ${sanitizeLightboardText(scoreText)}`;
  const colors = live
    ? { background: '#052e16', textDim: '#166534', textBright: '#4ade80' }
    : DEFAULT_COLORS;
  const pitch = lightSize + gap;
  const containerRef = useRef<HTMLDivElement>(null);
  const [cols, setCols] = useState(24);
  const [hoverActive, setHoverActive] = useState(false);
  const [drawGrid, setDrawGrid] = useState<PatternCell[][]>(() => makeGrid(rows, cols));

  useEffect(() => {
    const element = containerRef.current;
    if (!element) return;
    const measure = () => setCols(Math.max(1, Math.floor((element.clientWidth + gap) / pitch)));
    measure();
    if (typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    return () => observer.disconnect();
  }, [gap, pitch]);

  useEffect(() => setDrawGrid((previous) => resizeGrid(previous, rows, cols)), [rows, cols]);

  const messageColumns = useMemo(() => buildMessageColumns(text), [text]);
  const loopLength = messageColumns.length + cols;
  const [offset, setOffset] = useState(0);

  useEffect(() => {
    if (!text || hoverActive || loopLength === 0) return;
    const id = window.setInterval(() => setOffset((previous) => (previous + 1) % loopLength), updateInterval);
    return () => window.clearInterval(id);
  }, [text, hoverActive, updateInterval, loopLength]);

  const textBand = Math.floor((rows - CHAR_HEIGHT) / 2);
  const cells = useMemo(() => Array.from({ length: rows }, (_, row) => Array.from({ length: cols }, (_, column) => {
    const fontRow = row - textBand;
    const messageColumn = text && fontRow >= 0 && fontRow < CHAR_HEIGHT
      ? messageColumns[(offset + column) % loopLength]
      : undefined;
    return { bright: messageColumn?.[fontRow] ?? false, drawn: drawGrid[row]?.[column] ?? '0' as PatternCell };
  })), [cols, drawGrid, loopLength, messageColumns, offset, rows, text, textBand]);

  const clearHover = useCallback(() => setHoverActive(false), []);

  return (
    <div
      ref={containerRef}
      className="w-full select-none touch-none overflow-hidden rounded-md"
      style={{ backgroundColor: colors.background, padding: gap }}
      aria-label={`${name}: ${scoreText}`}
      onPointerEnter={() => setHoverActive(true)}
      onPointerLeave={clearHover}
    >
      <div className="grid" style={{ gridTemplateColumns: `repeat(${cols}, ${lightSize}px)`, gridAutoRows: `${lightSize}px`, gap }} aria-hidden="true">
        {cells.flatMap((row, rowIndex) => row.map((cell, columnIndex) => {
          const isBright = cell.bright;
          return (
            <div
              key={`${rowIndex}-${columnIndex}`}
              className="rounded-full transition-[opacity,background-color] duration-100"
              style={{ backgroundColor: isBright ? colors.textBright : colors.textDim, opacity: DRAW_OPACITY[cell.drawn] > 0 ? DRAW_OPACITY[cell.drawn] : 1 }}
            />
          );
        }))}
      </div>
    </div>
  );
}
