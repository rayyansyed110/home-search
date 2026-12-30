/** Draws a simple picture for the invented sample homes. Not used once real MLS photos arrive. */
const SKIES = [["#cfe3ec", "#eef5f7"], ["#f3d9c4", "#fbeee2"], ["#c9d8e8", "#eaf0f6"], ["#d8e6dc", "#f1f6f1"]];
const WALLS = ["#a9523a", "#c98f5f", "#8d5b4c", "#d9c9ae", "#7d8b8a", "#b9674a", "#e3d8c6", "#6f7f8c"];
const DOORS = ["#0f4c3a", "#2b3a55", "#7a2f22", "#33302c"];

function win(x: number, y: number, w: number, h: number, lit: boolean) {
  return `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="#f6f3ec"/><rect x="${x + 4}" y="${y + 4}" width="${w - 8}" height="${h - 8}" fill="${lit ? "#f4d58a" : "#5d7885"}"/><path d="M${x + w / 2} ${y}v${h}M${x} ${y + h / 2}h${w}" stroke="#f6f3ec" stroke-width="4"/>`;
}
const tree = (x: number, s: number) => `<rect x="${x - 5 * s}" y="${470 - 90 * s}" width="${10 * s}" height="${100 * s}" fill="#5b4636"/><circle cx="${x}" cy="${470 - 130 * s}" r="${62 * s}" fill="#4d7a5a"/><circle cx="${x + 34 * s}" cy="${470 - 100 * s}" r="${44 * s}" fill="#5f8f6a"/>`;

function outside(type: string, n: number) {
  const wall = WALLS[n % WALLS.length], door = DOORS[n % DOORS.length], r = (k: number) => (n * 31 + k * 17) % 10 > 6;
  if (["Coop", "Condo", "Apartment"].includes(type)) {
    const floors = 5 + (n % 3), cols = 6, h = floors * 62 + 60, top = 480 - h;
    let s = `<rect x="150" y="${top}" width="500" height="${h}" fill="${wall}"/><rect x="138" y="${top - 14}" width="524" height="18" fill="#f1ebdf"/>`;
    for (let f = 0; f < floors; f++) for (let c = 0; c < cols; c++) if (f < floors - 1 || c < 2 || c > 3) {
      s += win(178 + c * 78, top + 22 + f * 62, 44, 42, r(f * 7 + c));
      if (type === "Condo" && c % 3 === 1 && f < floors - 1) s += `<path d="M${168 + c * 78} ${top + 66 + f * 62}h64v-14h-64z" fill="none" stroke="#33302c" stroke-width="3"/>`;
    }
    return s + `<rect x="346" y="410" width="108" height="70" fill="${door}"/><rect x="330" y="398" width="140" height="12" fill="#f1ebdf"/>${tree(90, 0.9)}${tree(720, 1.05)}`;
  }
  if (type === "Townhouse" || type === "Multifamily") {
    let s = "";
    for (let k = -1; k < 3; k++) {
      const x = 70 + k * 240, w = WALLS[(n + k + 8) % WALLS.length];
      s += `<rect x="${x}" y="150" width="236" height="330" fill="${w}"/><rect x="${x - 4}" y="136" width="244" height="20" fill="#33302c"/>`;
      for (let f = 0; f < 3; f++) for (let c = 0; c < 3; c++) if (f < 2 || c > 0) s += win(x + 24 + c * 70, 176 + f * 96, 46, 66, r(k * 9 + f * 3 + c));
      s += `<rect x="${x + 22}" y="362" width="50" height="92" fill="${DOORS[(n + k + 4) % 4]}"/><path d="M${x + 10} 480h76v-9h-12v-9h-12v-9H${x + 10}z" fill="#c9bfae"/>`;
    }
    return s + tree(300, 0.75);
  }
  return `<rect x="180" y="250" width="440" height="230" fill="${wall}"/><path d="M150 256 400 108 650 256z" fill="#4a4f52"/><rect x="520" y="130" width="34" height="80" fill="#7a4a3a"/>`
    + win(236, 292, 84, 74, r(1)) + win(480, 292, 84, 74, r(2)) + win(372, 190, 56, 48, r(3))
    + `<rect x="362" y="350" width="76" height="130" fill="${door}"/><circle cx="424" cy="418" r="4" fill="#f1ebdf"/><path d="M346 480h108v-10H346z" fill="#c9bfae"/><path d="M330 340 400 306 470 340z" fill="#f1ebdf"/>${tree(92, 1.1)}${tree(716, 0.85)}`;
}
function inside(scene: number, n: number) {
  const wall = ["#e9e4d8", "#dfe7e4", "#efe3d6", "#e2e6ec"][n % 4], accent = WALLS[(n + 3) % WALLS.length], wood = ["#b98d62", "#a5774f", "#c9a57c"][n % 3];
  const base = `<rect width="800" height="600" fill="${wall}"/><path d="M0 430h800v170H0z" fill="${wood}"/><path d="M0 470h800M0 520h800M160 430v40M420 430v40M650 430v40M280 470v50M540 470v50" stroke="#00000018" stroke-width="3"/><rect y="418" width="800" height="12" fill="#fbf9f4"/>`;
  if (scene === 1) return base + `<g transform="translate(40 40)">${win(0, 40, 170, 220, false)}</g><rect x="330" y="110" width="190" height="130" fill="#fbf9f4"/><path d="M345 225 400 150l45 50 25-28 35 53z" fill="${accent}"/><rect x="270" y="300" width="330" height="110" rx="18" fill="#4f6d64"/><rect x="246" y="340" width="378" height="96" rx="18" fill="#5e8075"/><rect x="360" y="480" width="170" height="16" rx="4" fill="#33302c"/><path d="M380 496v44M510 496v44" stroke="#33302c" stroke-width="8"/><path d="M690 430V230" stroke="#33302c" stroke-width="6"/><path d="M650 230h80l-18-60h-44z" fill="#f4d58a"/>`;
  if (scene === 2) return base + `<rect x="60" y="90" width="230" height="130" fill="${accent}"/><rect x="510" y="90" width="230" height="130" fill="${accent}"/><path d="M175 90v130M625 90v130" stroke="#00000030" stroke-width="3"/>${win(325, 90, 150, 130, false)}<rect x="60" y="310" width="680" height="16" fill="#fbf9f4"/><rect x="60" y="326" width="680" height="130" fill="${accent}"/><path d="M230 326v130M400 326v130M570 326v130" stroke="#00000030" stroke-width="3"/><rect x="574" y="326" width="140" height="130" fill="#aab3b3"/><rect x="590" y="360" width="108" height="70" fill="#33302c"/><path d="M380 310v-46q20-24 40 0" fill="none" stroke="#8b9696" stroke-width="8"/>`;
  return base + `${win(560, 80, 170, 210, false)}<rect x="110" y="230" width="350" height="140" rx="10" fill="${wood}"/><rect x="110" y="330" width="350" height="110" fill="#fbf9f4"/><rect x="110" y="372" width="350" height="84" fill="${accent}"/><rect x="136" y="300" width="130" height="50" rx="14" fill="#fff"/><rect x="304" y="300" width="130" height="50" rx="14" fill="#fff"/><rect x="480" y="360" width="80" height="90" fill="#7a5a42"/><path d="M500 360h40l-8-50h-24z" fill="#f4d58a"/>`;
}

export async function GET(_: Request, { params }: { params: Promise<{ file: string }> }) {
  const m = /^([A-Za-z]{1,20})-(\d{1,5})-([0-3])\.svg$/.exec((await params).file);
  if (!m) return new Response("Not found", { status: 404 });
  const n = Number(m[2]), scene = Number(m[3]), [a, b] = SKIES[n % 4];
  const art = scene === 0
    ? `<defs><linearGradient id="s" x2="0" y2="1"><stop stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient></defs><rect width="800" height="600" fill="url(#s)"/>${outside(m[1], n)}<rect y="480" width="800" height="34" fill="#c7c9c4"/><rect y="514" width="800" height="86" fill="#5b6163"/><path d="M40 560h120M280 560h120M520 560h120" stroke="#e8e4d8" stroke-width="6"/>`
    : inside(scene, n);
  return new Response(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 600">${art}</svg>`, {
    headers: { "Content-Type": "image/svg+xml", "Cache-Control": "public, max-age=31536000, immutable" },
  });
}
