/** The street along the bottom of the home page. */
export function Rowhouses() {
  const homes = [
    { w: 150, h: 190, c: "#b8432a", f: 3 }, { w: 130, h: 160, c: "#d9b48a", f: 2 }, { w: 130, h: 160, c: "#8f5a48", f: 2 }, { w: 210, h: 238, c: "#c98f5f", f: 4 },
    { w: 140, h: 175, c: "#5e8075", f: 3 }, { w: 140, h: 175, c: "#b8432a", f: 3 }, { w: 170, h: 215, c: "#e3d3b6", f: 3 }, { w: 130, h: 150, c: "#7d6a5c", f: 2 },
    { w: 220, h: 245, c: "#a9523a", f: 4 }, { w: 140, h: 170, c: "#d9b48a", f: 3 }, { w: 150, h: 195, c: "#4f6d64", f: 3 },
  ];
  let x = 0;
  return (
    <svg viewBox="0 0 1710 270" preserveAspectRatio="xMidYMax slice" className="absolute inset-x-0 bottom-0 h-36 w-full sm:h-56" aria-hidden>
      {homes.map((b, i) => {
        const left = x, top = 262 - b.h, cols = Math.floor(b.w / 45), gap = (b.w - cols * 24) / (cols + 1), step = (b.h - 58) / b.f;
        x += b.w;
        return (
          <g key={i}>
            <rect x={left} y={top} width={b.w} height={b.h} fill={b.c} /><rect x={left - 3} y={top - 8} width={b.w + 6} height="11" fill="#14211d" />
            {Array.from({ length: b.f * cols }, (_, k) => <rect key={k} x={left + gap + (k % cols) * (24 + gap)} y={top + 16 + Math.floor(k / cols) * step} width="24" height={Math.min(34, step - 10)} fill={(k * 7 + i * 5) % 6 === 0 ? "#f4d58a" : "#f1f5f4"} />)}
            <rect x={left + b.w / 2 - 14} y="214" width="28" height="48" fill="#14211d" />
          </g>
        );
      })}
      <rect y="260" width="1710" height="10" fill="#14211d" />
    </svg>
  );
}
