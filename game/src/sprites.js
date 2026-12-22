// Procedural sprite art: every kart, palm, stall, lighthouse and banana is
// drawn with canvas paths at boot — no image files, no borrowed art. Sprites
// are anchored bottom-centre; the renderer scales them by projected depth.

function canvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  return [c, c.getContext('2d')];
}
function rr(g, x, y, w, h, r) {
  g.beginPath();
  g.roundRect(x, y, w, h, r);
}
function ellipse(g, x, y, rx, ry, color) {
  g.fillStyle = color;
  g.beginPath(); g.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2); g.fill();
}
function shade(hex, f) {
  const n = parseInt(hex.slice(1), 16);
  const r = Math.min(255, Math.max(0, Math.round(((n >> 16) & 255) * f)));
  const gg = Math.min(255, Math.max(0, Math.round(((n >> 8) & 255) * f)));
  const b = Math.min(255, Math.max(0, Math.round((n & 255) * f)));
  return `rgb(${r},${gg},${b})`;
}

/** Rear three-quarter kart with driver, spoiler, exhausts and fat rear tyres. */
export function kartSprite(def, number) {
  const [c, g] = canvas(260, 200);
  const cx = 130;
  // ground shadow
  ellipse(g, cx, 186, 104, 13, 'rgba(20,30,40,0.30)');
  // rear tyres
  for (const s of [-1, 1]) {
    rr(g, cx + s * 88 - 30, 118, 60, 66, 16); g.fillStyle = '#23262b'; g.fill();
    rr(g, cx + s * 88 - 30, 118, 60, 20, 10); g.fillStyle = '#34383f'; g.fill();
    ellipse(g, cx + s * 88, 152, 17, 17, '#cfd6dd');
    ellipse(g, cx + s * 88, 152, 8, 8, '#6c757d');
    // front tyres peeking out
    rr(g, cx + s * 72 - 17, 96, 34, 40, 11); g.fillStyle = '#2b2f36'; g.fill();
    ellipse(g, cx + s * 72, 116, 9, 9, '#aeb6bf');
  }
  // body shell
  const bodyGrad = g.createLinearGradient(0, 84, 0, 172);
  bodyGrad.addColorStop(0, shade(def.kart, 1.18));
  bodyGrad.addColorStop(0.55, def.kart);
  bodyGrad.addColorStop(1, shade(def.kart, 0.72));
  rr(g, cx - 82, 104, 164, 62, 24); g.fillStyle = bodyGrad; g.fill();
  rr(g, cx - 82, 104, 164, 16, 8); g.fillStyle = 'rgba(255,255,255,0.35)'; g.fill();
  // nose cone hint between front tyres
  g.beginPath();
  g.moveTo(cx - 34, 108); g.lineTo(cx + 34, 108); g.lineTo(cx + 16, 82); g.lineTo(cx - 16, 82);
  g.closePath(); g.fillStyle = shade(def.kart, 0.9); g.fill();
  // white racing stripe
  rr(g, cx - 13, 80, 26, 86, 8); g.fillStyle = 'rgba(255,255,255,0.85)'; g.fill();
  // seat + driver torso
  rr(g, cx - 44, 66, 88, 58, 18); g.fillStyle = '#343a40'; g.fill();
  rr(g, cx - 36, 58, 72, 52, 20); g.fillStyle = def.suit; g.fill();
  rr(g, cx - 36, 58, 72, 14, 7); g.fillStyle = 'rgba(255,255,255,0.28)'; g.fill();
  // arms to the wheel
  g.strokeStyle = def.suit; g.lineWidth = 17; g.lineCap = 'round';
  for (const s of [-1, 1]) {
    g.beginPath(); g.moveTo(cx + s * 34, 76); g.lineTo(cx + s * 52, 102); g.stroke();
    ellipse(g, cx + s * 53, 103, 10, 10, '#f2c29b'); // gloves/hands
  }
  // steering wheel
  g.strokeStyle = '#212529'; g.lineWidth = 8;
  g.beginPath(); g.ellipse(cx, 98, 34, 13, 0, 0, Math.PI * 2); g.stroke();
  // helmet with visor stripe and shine
  ellipse(g, cx, 40, 34, 32, def.helmet);
  g.beginPath(); g.ellipse(cx, 40, 34, 32, 0, Math.PI * 1.05, Math.PI * 1.95);
  g.lineTo(cx, 40); g.closePath(); g.fillStyle = shade(def.kart, 1); g.fill();
  rr(g, cx - 30, 34, 60, 13, 6); g.fillStyle = 'rgba(20,30,45,0.85)'; g.fill();
  ellipse(g, cx - 13, 24, 10, 6, 'rgba(255,255,255,0.75)');
  // spoiler on struts
  g.fillStyle = '#343a40';
  g.fillRect(cx - 58, 92, 9, 26); g.fillRect(cx + 49, 92, 9, 26);
  rr(g, cx - 86, 74, 172, 19, 9); g.fillStyle = shade(def.kart, 0.82); g.fill();
  rr(g, cx - 86, 74, 172, 8, 4); g.fillStyle = 'rgba(255,255,255,0.4)'; g.fill();
  for (const s of [-1, 1]) { rr(g, cx + s * 86 - 7, 66, 14, 34, 5); g.fillStyle = shade(def.kart, 0.7); g.fill(); }
  // number roundel
  ellipse(g, cx, 140, 21, 21, '#ffffff');
  g.strokeStyle = shade(def.kart, 0.75); g.lineWidth = 4;
  g.beginPath(); g.arc(cx, 140, 19, 0, Math.PI * 2); g.stroke();
  g.fillStyle = '#212529';
  g.font = 'bold 26px "Trebuchet MS", sans-serif';
  g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText(String(number), cx, 142);
  // exhausts
  for (const s of [-1, 1]) {
    rr(g, cx + s * 46 - 11, 158, 22, 16, 5); g.fillStyle = '#868e96'; g.fill();
    ellipse(g, cx + s * 46, 168, 7, 5, '#343a40');
  }
  return c;
}

const DRAW = {
  palm(g, w, h) {
    g.strokeStyle = '#8a5a33'; g.lineWidth = 13; g.lineCap = 'round';
    g.beginPath(); g.moveTo(w / 2, h); g.quadraticCurveTo(w / 2 + 14, h * 0.55, w / 2 + 34, h * 0.3); g.stroke();
    g.strokeStyle = '#a06a3b'; g.lineWidth = 6;
    for (let i = 0; i < 5; i++) {
      g.beginPath(); g.moveTo(w / 2 - 4, h - i * h * 0.13); g.lineTo(w / 2 + 12, h - i * h * 0.13 - 8); g.stroke();
    }
    const tx = w / 2 + 34, ty = h * 0.3;
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      g.strokeStyle = i % 2 ? '#2f9e44' : '#37b24d'; g.lineWidth = 9;
      g.beginPath(); g.moveTo(tx, ty);
      g.quadraticCurveTo(tx + Math.cos(a) * 52, ty + Math.sin(a) * 30 - 22,
        tx + Math.cos(a) * 86, ty + Math.sin(a) * 44 + 26);
      g.stroke();
    }
    ellipse(g, tx - 8, ty + 10, 9, 9, '#6b4226');
    ellipse(g, tx + 9, ty + 12, 8, 8, '#7d4f2a');
  },
  stall(g, w, h) {
    const cols = ['#e63946', '#ffffff'];
    g.fillStyle = '#8a5a33'; g.fillRect(w * 0.14, h * 0.42, 9, h * 0.58);
    g.fillRect(w * 0.82, h * 0.42, 9, h * 0.58);
    rr(g, w * 0.08, h * 0.62, w * 0.84, h * 0.38, 6); g.fillStyle = '#a9743f'; g.fill();
    rr(g, w * 0.08, h * 0.62, w * 0.84, 12, 5); g.fillStyle = '#c98d54'; g.fill();
    for (let i = 0; i < 6; i++) { // striped awning
      g.fillStyle = cols[i % 2];
      g.beginPath();
      const x = w * 0.04 + i * w * 0.155;
      g.moveTo(x, h * 0.44); g.lineTo(x + w * 0.155, h * 0.44);
      g.lineTo(x + w * 0.11, h * 0.16); g.lineTo(x + w * 0.045, h * 0.16);
      g.closePath(); g.fill();
      ellipse(g, x + w * 0.077, h * 0.45, w * 0.077, 9, cols[i % 2]);
    }
    const goods = ['#ffd60a', '#ff70a6', '#2ec4b6', '#ff9770', '#9b5de5', '#8ac926'];
    goods.forEach((col, i) => ellipse(g, w * (0.2 + i * 0.12), h * 0.58, 13, 11, col));
  },
  umbrella(g, w, h) {
    g.strokeStyle = '#e9ecef'; g.lineWidth = 7;
    g.beginPath(); g.moveTo(w / 2, h); g.lineTo(w / 2 + 8, h * 0.34); g.stroke();
    const cols = ['#ffcf3f', '#ffffff', '#ff70a6', '#ffffff'];
    for (let i = 0; i < 4; i++) {
      g.fillStyle = cols[i];
      g.beginPath();
      g.moveTo(w / 2 + 8, h * 0.3);
      g.arc(w / 2 + 8, h * 0.36, w * 0.46, Math.PI + i * Math.PI / 4, Math.PI + (i + 1) * Math.PI / 4);
      g.closePath(); g.fill();
    }
    ellipse(g, w * 0.3, h * 0.94, w * 0.26, 10, '#2ec4b6'); // beach towel
    ellipse(g, w * 0.72, h * 0.9, 15, 15, '#e63946');      // beach ball
    ellipse(g, w * 0.72, h * 0.9, 6, 15, '#ffffff');
  },
  buoy(g, w, h) {
    ellipse(g, w / 2, h * 0.94, w * 0.42, 9, 'rgba(255,255,255,0.55)');
    g.beginPath();
    g.moveTo(w * 0.2, h * 0.92); g.lineTo(w * 0.38, h * 0.34); g.lineTo(w * 0.62, h * 0.34); g.lineTo(w * 0.8, h * 0.92);
    g.closePath(); g.fillStyle = '#e63946'; g.fill();
    g.fillStyle = '#ffffff'; g.fillRect(w * 0.3, h * 0.58, w * 0.4, h * 0.14);
    ellipse(g, w / 2, h * 0.3, 13, 13, '#ffd60a');
    ellipse(g, w / 2, h * 0.3, 6, 6, '#fff3b0');
  },
  sign(g, w, h) {
    g.fillStyle = '#6c757d'; g.fillRect(w / 2 - 5, h * 0.4, 10, h * 0.6);
    rr(g, w * 0.06, h * 0.06, w * 0.88, h * 0.4, 12); g.fillStyle = '#118ab2'; g.fill();
    rr(g, w * 0.06, h * 0.06, w * 0.88, h * 0.4, 12);
    g.strokeStyle = '#ffffff'; g.lineWidth = 5; g.stroke();
    g.fillStyle = '#ffffff';
    g.beginPath(); // chevron arrow
    g.moveTo(w * 0.3, h * 0.16); g.lineTo(w * 0.58, h * 0.26); g.lineTo(w * 0.3, h * 0.36);
    g.lineTo(w * 0.3, h * 0.29); g.lineTo(w * 0.45, h * 0.26); g.lineTo(w * 0.3, h * 0.23);
    g.closePath(); g.fill();
    ellipse(g, w * 0.72, h * 0.26, 9, 9, '#ffd60a');
  },
  lamp(g, w, h) {
    g.fillStyle = '#343a40'; g.fillRect(w / 2 - 5, h * 0.18, 10, h * 0.82);
    g.fillRect(w / 2 - 16, h * 0.96, 32, 8);
    const glow = g.createRadialGradient(w / 2, h * 0.13, 2, w / 2, h * 0.13, 44);
    glow.addColorStop(0, 'rgba(255,240,170,0.95)');
    glow.addColorStop(1, 'rgba(255,240,170,0)');
    g.fillStyle = glow; g.beginPath(); g.arc(w / 2, h * 0.13, 44, 0, Math.PI * 2); g.fill();
    ellipse(g, w / 2, h * 0.13, 15, 17, '#ffe98a');
    g.beginPath(); g.moveTo(w / 2 - 22, h * 0.08); g.lineTo(w / 2 + 22, h * 0.08); g.lineTo(w / 2, h * -0.02);
    g.closePath(); g.fillStyle = '#e63946'; g.fill();
  },
  crate(g, w, h) {
    for (const [x, y, s, col] of [[0.08, 0.52, 0.44, '#c98d54'], [0.5, 0.52, 0.44, '#b57e46'], [0.29, 0.1, 0.44, '#d9a05f']]) {
      rr(g, w * x, h * y, w * s, h * s, 5); g.fillStyle = col; g.fill();
      g.strokeStyle = 'rgba(90,55,20,0.65)'; g.lineWidth = 5;
      g.strokeRect(w * x + 4, h * y + 4, w * s - 8, h * s - 8);
      g.beginPath();
      g.moveTo(w * x, h * y); g.lineTo(w * (x + s), h * (y + s));
      g.moveTo(w * (x + s), h * y); g.lineTo(w * x, h * (y + s));
      g.stroke();
    }
    ellipse(g, w * 0.5, h * 0.08, 14, 11, '#8ac926'); // melons on top
    ellipse(g, w * 0.66, h * 0.1, 12, 10, '#74b816');
  },
  'balloon-pole'(g, w, h) {
    g.fillStyle = '#6c757d'; g.fillRect(w / 2 - 4, h * 0.3, 8, h * 0.7);
    const cols = ['#e63946', '#ffd60a', '#2ec4b6', '#ff70a6', '#4361ee', '#ff9770'];
    cols.forEach((col, i) => {
      const a = (i / cols.length) * Math.PI * 2;
      const x = w / 2 + Math.cos(a) * w * 0.3, y = h * 0.2 + Math.sin(a) * h * 0.13;
      ellipse(g, x, y, 21, 25, col);
      ellipse(g, x - 7, y - 9, 6, 8, 'rgba(255,255,255,0.65)');
    });
  },
  bunting(g, w, h) {
    g.fillStyle = '#8a5a33'; g.fillRect(w / 2 - 4, h * 0.12, 8, h * 0.88);
    const cols = ['#e63946', '#ffd60a', '#2ec4b6', '#ff70a6', '#4361ee'];
    cols.forEach((col, i) => {
      const x = w * 0.08 + i * w * 0.17, y = h * 0.16 + Math.sin(i / 4 * Math.PI) * h * 0.07;
      g.fillStyle = col;
      g.beginPath(); g.moveTo(x, y); g.lineTo(x + w * 0.15, y); g.lineTo(x + w * 0.075, y + h * 0.2);
      g.closePath(); g.fill();
    });
  },
  cactus(g, w, h) {
    g.fillStyle = '#2f9e44';
    rr(g, w * 0.42, h * 0.12, w * 0.17, h * 0.88, 18); g.fill();
    rr(g, w * 0.14, h * 0.34, w * 0.13, h * 0.34, 13); g.fill();
    rr(g, w * 0.14, h * 0.58, w * 0.3, w * 0.13, 13); g.fill();
    rr(g, w * 0.74, h * 0.26, w * 0.13, h * 0.4, 13); g.fill();
    rr(g, w * 0.58, h * 0.54, w * 0.29, w * 0.13, 13); g.fill();
    ellipse(g, w * 0.5, h * 0.1, 12, 10, '#ff70a6');
    ellipse(g, w * 0.5, h * 0.1, 5, 4, '#ffd60a');
  },
  lighthouse(g, w, h) {
    for (let i = 0; i < 5; i++) {
      const y = h * (0.24 + i * 0.152), inset = i * w * 0.016;
      g.fillStyle = i % 2 ? '#ffffff' : '#e63946';
      g.beginPath();
      g.moveTo(w * 0.3 + inset, y + h * 0.152); g.lineTo(w * 0.34 + inset * 0.6, y);
      g.lineTo(w * 0.66 - inset * 0.6, y); g.lineTo(w * 0.7 - inset, y + h * 0.152);
      g.closePath(); g.fill();
    }
    rr(g, w * 0.44, h * 0.82, w * 0.12, h * 0.18, 8); g.fillStyle = '#343a40'; g.fill();
    ellipse(g, w * 0.5, h * 0.44, 9, 12, '#ffe98a');
    ellipse(g, w * 0.5, h * 0.68, 9, 12, '#ffe98a');
    g.fillStyle = '#343a40'; g.fillRect(w * 0.28, h * 0.2, w * 0.44, h * 0.045);
    rr(g, w * 0.36, h * 0.1, w * 0.28, h * 0.11, 6); g.fillStyle = '#ffe98a'; g.fill();
    const glow = g.createRadialGradient(w / 2, h * 0.155, 4, w / 2, h * 0.155, w * 0.42);
    glow.addColorStop(0, 'rgba(255,240,170,0.8)'); glow.addColorStop(1, 'rgba(255,240,170,0)');
    g.fillStyle = glow; g.beginPath(); g.arc(w / 2, h * 0.155, w * 0.42, 0, Math.PI * 2); g.fill();
    g.beginPath(); g.moveTo(w * 0.3, h * 0.1); g.lineTo(w * 0.7, h * 0.1); g.lineTo(w * 0.5, h * 0.005);
    g.closePath(); g.fillStyle = '#c2255c'; g.fill();
    ellipse(g, w / 2, h * 0.99, w * 0.42, h * 0.035, '#868e96'); // rocks
    ellipse(g, w * 0.24, h * 0.98, w * 0.18, h * 0.03, '#6c757d');
  },
  ferris(g, w, h) {
    const cx = w / 2, cy = h * 0.42, r = w * 0.44;
    g.strokeStyle = '#495057'; g.lineWidth = 13; g.lineCap = 'round';
    g.beginPath(); g.moveTo(cx, cy); g.lineTo(cx - r * 0.62, h); g.stroke();
    g.beginPath(); g.moveTo(cx, cy); g.lineTo(cx + r * 0.62, h); g.stroke();
    g.strokeStyle = '#e9ecef'; g.lineWidth = 9;
    g.beginPath(); g.arc(cx, cy, r, 0, Math.PI * 2); g.stroke();
    g.beginPath(); g.arc(cx, cy, r * 0.72, 0, Math.PI * 2); g.stroke();
    const cols = ['#e63946', '#ffd60a', '#2ec4b6', '#ff70a6', '#4361ee', '#ff9770', '#8ac926', '#9b5de5'];
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      const x = cx + Math.cos(a) * r, y = cy + Math.sin(a) * r;
      g.strokeStyle = 'rgba(233,236,239,0.85)'; g.lineWidth = 5;
      g.beginPath(); g.moveTo(cx, cy); g.lineTo(x, y); g.stroke();
      if (i % 1 === 0) {
        rr(g, x - 17, y - 4, 34, 28, 9); g.fillStyle = cols[i % cols.length]; g.fill();
        rr(g, x - 17, y - 4, 34, 10, 5); g.fillStyle = 'rgba(255,255,255,0.45)'; g.fill();
      }
    }
    ellipse(g, cx, cy, 20, 20, '#ffd60a');
    ellipse(g, cx, cy, 9, 9, '#e63946');
  },
  boat(g, w, h) {
    ellipse(g, w / 2, h * 0.93, w * 0.46, 10, 'rgba(255,255,255,0.5)');
    g.beginPath();
    g.moveTo(w * 0.06, h * 0.68); g.lineTo(w * 0.94, h * 0.68);
    g.lineTo(w * 0.8, h * 0.92); g.lineTo(w * 0.24, h * 0.92);
    g.closePath(); g.fillStyle = '#c2255c'; g.fill();
    g.fillStyle = '#ffffff'; g.fillRect(w * 0.06, h * 0.68, w * 0.88, h * 0.07);
    g.fillStyle = '#8a5a33'; g.fillRect(w * 0.48, h * 0.08, 8, h * 0.62);
    g.beginPath(); // big sail
    g.moveTo(w * 0.53, h * 0.1); g.lineTo(w * 0.53, h * 0.64); g.lineTo(w * 0.86, h * 0.64);
    g.closePath(); g.fillStyle = '#ffffff'; g.fill();
    g.beginPath(); // striped jib
    g.moveTo(w * 0.46, h * 0.14); g.lineTo(w * 0.46, h * 0.64); g.lineTo(w * 0.16, h * 0.64);
    g.closePath(); g.fillStyle = '#ffd60a'; g.fill();
    g.beginPath();
    g.moveTo(w * 0.46, h * 0.3); g.lineTo(w * 0.46, h * 0.46); g.lineTo(w * 0.3, h * 0.46);
    g.closePath(); g.fillStyle = '#2ec4b6'; g.fill();
    g.fillStyle = '#e63946'; // pennant
    g.beginPath(); g.moveTo(w * 0.52, h * 0.06); g.lineTo(w * 0.68, h * 0.1); g.lineTo(w * 0.52, h * 0.14);
    g.closePath(); g.fill();
  },
  grandstand(g, w, h) {
    g.fillStyle = '#495057'; g.fillRect(w * 0.04, h * 0.3, w * 0.92, h * 0.7);
    const cols = ['#e63946', '#ffd60a', '#2ec4b6', '#ff70a6', '#4361ee', '#f8f9fa', '#ff9770'];
    for (let row = 0; row < 5; row++) {
      for (let i = 0; i < 22; i++) {
        const x = w * 0.08 + i * w * 0.04 + (row % 2) * 6;
        const y = h * (0.4 + row * 0.115);
        ellipse(g, x, y, 8, 9, cols[(i * 3 + row * 5) % cols.length]);
        ellipse(g, x, y - 9, 5, 5, '#f2c29b');
      }
    }
    g.beginPath(); // roof
    g.moveTo(w * 0.0, h * 0.3); g.lineTo(w * 0.5, h * 0.08); g.lineTo(w * 1.0, h * 0.3);
    g.lineTo(w * 0.96, h * 0.36); g.lineTo(w * 0.04, h * 0.36);
    g.closePath(); g.fillStyle = '#118ab2'; g.fill();
    rr(g, w * 0.3, h * 0.13, w * 0.4, h * 0.11, 8); g.fillStyle = '#ffd60a'; g.fill();
    g.fillStyle = '#7f4f24';
    g.font = `bold ${Math.round(h * 0.085)}px "Trebuchet MS", sans-serif`;
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText('HARBORLIGHT', w / 2, h * 0.19);
  },
  itembox(g, w, h) {
    const grad = g.createLinearGradient(0, 0, 0, h);
    grad.addColorStop(0, '#ffe066'); grad.addColorStop(1, '#ff8500');
    rr(g, w * 0.1, h * 0.1, w * 0.8, h * 0.8, 18); g.fillStyle = grad; g.fill();
    rr(g, w * 0.1, h * 0.1, w * 0.8, h * 0.8, 18);
    g.strokeStyle = '#ffffff'; g.lineWidth = 8; g.stroke();
    rr(g, w * 0.22, h * 0.2, w * 0.56, h * 0.6, 12);
    g.strokeStyle = 'rgba(255,255,255,0.75)'; g.lineWidth = 5; g.stroke();
    g.fillStyle = '#ffffff';
    g.font = `bold ${Math.round(h * 0.52)}px "Trebuchet MS", sans-serif`;
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText('?', w / 2, h * 0.54);
    ellipse(g, w * 0.3, h * 0.24, 12, 7, 'rgba(255,255,255,0.8)');
  },
  banana(g, w, h) {
    g.strokeStyle = '#ffd60a'; g.lineWidth = h * 0.3; g.lineCap = 'round';
    g.beginPath(); g.arc(w / 2, h * 0.18, w * 0.34, Math.PI * 0.15, Math.PI * 0.85); g.stroke();
    g.strokeStyle = '#f4b400'; g.lineWidth = h * 0.13;
    g.beginPath(); g.arc(w / 2, h * 0.18, w * 0.34, Math.PI * 0.2, Math.PI * 0.8); g.stroke();
    g.strokeStyle = '#8a5a33'; g.lineWidth = 7;
    g.beginPath(); g.moveTo(w * 0.82, h * 0.42); g.lineTo(w * 0.9, h * 0.26); g.stroke();
  },
  rocket(g, w, h) {
    // side-on rocket, nose to the right; renderer rotates it toward travel
    ellipse(g, w * 0.52, h * 0.5, w * 0.34, h * 0.24, '#e9ecef');
    g.beginPath();
    g.moveTo(w * 0.78, h * 0.3); g.lineTo(w * 0.99, h * 0.5); g.lineTo(w * 0.78, h * 0.7);
    g.closePath(); g.fillStyle = '#e63946'; g.fill();
    for (const s of [-1, 1]) {
      g.beginPath();
      g.moveTo(w * 0.3, h * 0.5 + s * h * 0.16);
      g.lineTo(w * 0.12, h * 0.5 + s * h * 0.44);
      g.lineTo(w * 0.42, h * 0.5 + s * h * 0.2);
      g.closePath(); g.fillStyle = '#4361ee'; g.fill();
    }
    ellipse(g, w * 0.62, h * 0.5, 13, 13, '#4cc9f0');
    ellipse(g, w * 0.62, h * 0.5, 13, 13, 'rgba(255,255,255,0)');
    g.strokeStyle = '#adb5bd'; g.lineWidth = 4;
    g.beginPath(); g.arc(w * 0.62, h * 0.5, 13, 0, Math.PI * 2); g.stroke();
    g.beginPath(); // flame
    g.moveTo(w * 0.2, h * 0.36); g.lineTo(w * 0.01, h * 0.5); g.lineTo(w * 0.2, h * 0.64);
    g.closePath(); g.fillStyle = '#ff8500'; g.fill();
    g.beginPath();
    g.moveTo(w * 0.2, h * 0.43); g.lineTo(w * 0.08, h * 0.5); g.lineTo(w * 0.2, h * 0.57);
    g.closePath(); g.fillStyle = '#ffd60a'; g.fill();
  },
};

const SIZES = {
  palm: [220, 300], stall: [240, 200], umbrella: [220, 210], buoy: [130, 170],
  sign: [150, 210], lamp: [110, 280], crate: [190, 180], 'balloon-pole': [190, 290],
  bunting: [210, 250], cactus: [170, 270], lighthouse: [280, 560], ferris: [560, 560],
  boat: [380, 340], grandstand: [640, 340], itembox: [120, 120], banana: [110, 80],
  rocket: [170, 110],
};

/** World height of a sprite kind (for projection scaling). */
export const SPRITE_WORLD_H = {
  palm: 3400, stall: 2300, umbrella: 2200, buoy: 1700, sign: 1850, lamp: 3200,
  crate: 1900, 'balloon-pole': 3300, bunting: 2050, cactus: 3000,
  lighthouse: 9500, ferris: 10500, boat: 5200, grandstand: 5600,
  itembox: 680, banana: 520, rocket: 460,
};

let cache = null;
export function sprites() {
  if (cache) return cache;
  cache = {};
  for (const [kind, draw] of Object.entries(DRAW)) {
    const [w, h] = SIZES[kind];
    const [c, g] = canvas(w, h);
    draw(g, w, h);
    cache[kind] = c;
  }
  return cache;
}
