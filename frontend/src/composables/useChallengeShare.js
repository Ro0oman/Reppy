import { ref } from 'vue';
import { useNotificationStore } from '@/stores/notification';
import { useI18nStore } from '@/stores/i18n';

// Client-side share-image generator for finished challenges (Issue #201).
// Pure Canvas API — no extra dependencies. Exports static PNG.

const PRIMARY = 'hsl(215 92% 56%)'; // Reppy Electric Blue
const AMBER = '#f59e0b';
const FONT = "'Inter Tight', Inter, system-ui, sans-serif";

const FORMATS = {
  story: {
    w: 1080, h: 1920,
    logoY: 175, pillY: 285, midY: 900, resultY: 1340, footerY: 1800,
    avR: 132, nameFont: 46, scoreFont: 150,
  },
  square: {
    w: 1080, h: 1080,
    logoY: 110, pillY: 200, midY: 560, resultY: 850, footerY: 1010,
    avR: 116, nameFont: 42, scoreFont: 128,
  },
};

function loadImage(src, cors = false) {
  return new Promise((resolve) => {
    if (!src) return resolve(null);
    const img = new Image();
    if (cors) img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawCover(ctx, img, x, y, w, h) {
  const ir = img.width / img.height;
  const cr = w / h;
  let dw, dh, dx, dy;
  if (ir > cr) { dh = h; dw = h * ir; dx = x + (w - dw) / 2; dy = y; }
  else { dw = w; dh = w / ir; dx = x; dy = y + (h - dh) / 2; }
  ctx.drawImage(img, dx, dy, dw, dh);
}

function truncate(ctx, str, maxW) {
  if (ctx.measureText(str).width <= maxW) return str;
  let s = str;
  while (s.length > 1 && ctx.measureText(s + '…').width > maxW) s = s.slice(0, -1);
  return s + '…';
}

function setShadow(ctx, blur = 0) {
  ctx.shadowColor = blur ? 'rgba(0,0,0,0.9)' : 'transparent';
  ctx.shadowBlur = blur;
  ctx.shadowOffsetY = blur ? 3 : 0;
}

function drawAvatar(ctx, img, cx, cy, r, ringColor, name, dimmed) {
  ctx.save();
  if (dimmed) ctx.globalAlpha = 0.4;
  if (ringColor === AMBER) {
    ctx.save();
    ctx.shadowColor = 'rgba(245,158,11,0.7)';
    ctx.shadowBlur = 50;
    ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(245,158,11,0.25)'; ctx.fill();
    ctx.restore();
  }
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(255,255,255,0.10)'; ctx.fill();
  if (img) {
    ctx.save();
    ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.clip();
    drawCover(ctx, img, cx - r, cy - r, r * 2, r * 2);
    ctx.restore();
  } else {
    ctx.font = `900 ${Math.round(r)}px ${FONT}`;
    ctx.fillStyle = '#fff';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText([...(name || '?')][0].toUpperCase(), cx, cy + 2);
  }
  ctx.lineWidth = 9;
  ctx.strokeStyle = ringColor;
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.stroke();
  ctx.restore();
}

function epicResultText(ctx, c, maxW, locale) {
  const es = locale === 'es';
  if (!c.winner_id) return { txt: es ? '⚔️ EMPATE' : '⚔️ DRAW', color: '#fff' };
  const challengerWon = c.winner_id === c.challenger_id;
  const wn = (challengerWon ? c.challenger_name : c.challenged_name || '').toUpperCase();
  const score = Number(challengerWon ? c.challenger_score : c.challenged_score || 0).toLocaleString(es ? 'es' : 'en');
  let raw;
  if (es) {
    if (c.goal_type === 'damage') raw = `🏆 ${wn} INFLIGIÓ ${score} DE DAÑO`;
    else if (c.goal_type === 'reps') raw = `🏆 ${wn} COMPLETÓ ${score} REPS`;
    else raw = `🏆 ${wn} DOMINA EL RETO`;
  } else {
    if (c.goal_type === 'damage') raw = `🏆 ${wn} DEALT ${score} DAMAGE`;
    else if (c.goal_type === 'reps') raw = `🏆 ${wn} COMPLETED ${score} REPS`;
    else raw = `🏆 ${wn} DOMINATES THE CHALLENGE`;
  }
  return { txt: truncate(ctx, raw, maxW), color: AMBER };
}

function renderCard({ c, format, bgImg, av1, av2, locale }) {
  const es = locale === 'es';
  const L = FORMATS[format];
  const W = L.w, H = L.h;
  const canvas = document.createElement('canvas');
  canvas.width = W; canvas.height = H;
  const ctx = canvas.getContext('2d');
  const cx = W / 2;

  const challengerWon = c.winner_id === c.challenger_id;
  const challengedWon = c.winner_id === c.challenged_id;

  // Background
  ctx.fillStyle = '#0a0a0a';
  ctx.fillRect(0, 0, W, H);
  if (bgImg) drawCover(ctx, bgImg, 0, 0, W, H);
  ctx.fillStyle = 'rgba(0,0,0,0.74)';
  ctx.fillRect(0, 0, W, H);
  const grad = ctx.createLinearGradient(0, 0, 0, H);
  grad.addColorStop(0, 'rgba(0,0,0,0.55)');
  grad.addColorStop(0.5, 'rgba(0,0,0,0.10)');
  grad.addColorStop(1, 'rgba(0,0,0,0.88)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, W, H);

  // Logo
  const ls = 74;
  ctx.font = `900 56px ${FONT}`;
  const wordW = ctx.measureText('REPPY').width;
  const totalW = ls + 22 + wordW + 26;
  let lx = cx - totalW / 2;
  const ly = L.logoY;
  setShadow(ctx, 18);
  roundRect(ctx, lx, ly - ls / 2, ls, ls, 20);
  ctx.fillStyle = PRIMARY; ctx.fill();
  setShadow(ctx, 0);
  ctx.fillStyle = '#fff';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.font = `900 44px ${FONT}`;
  ctx.fillText('R', lx + ls / 2, ly + 2);
  ctx.textAlign = 'left';
  ctx.font = `900 56px ${FONT}`;
  setShadow(ctx, 12);
  ctx.fillText('REPPY', lx + ls + 22, ly);
  ctx.fillStyle = PRIMARY;
  ctx.fillText('.', lx + ls + 22 + wordW, ly);
  setShadow(ctx, 0);

  // Title pill
  ctx.font = `900 30px ${FONT}`;
  const titleTxt = (c.status === 'finished'
    ? (es ? 'RETO FINALIZADO' : 'CHALLENGE FINISHED')
    : (es ? 'RETO' : 'CHALLENGE'));
  const tW = ctx.measureText(titleTxt).width;
  const pillW = tW + 64, pillH = 56;
  roundRect(ctx, cx - pillW / 2, L.pillY - pillH / 2, pillW, pillH, pillH / 2);
  ctx.fillStyle = 'rgba(255,255,255,0.12)'; ctx.fill();
  ctx.lineWidth = 2; ctx.strokeStyle = 'rgba(255,255,255,0.25)'; ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(titleTxt, cx, L.pillY + 2);

  // VS block
  const colX1 = W * 0.27;
  const colX2 = W * 0.73;
  const midY = L.midY;
  const avR = L.avR;
  const avCy = midY - avR - 30;
  const maxNameW = W * 0.38;

  const players = [
    { x: colX1, img: av1, name: c.challenger_name, score: c.challenger_score, won: challengerWon, color: PRIMARY },
    { x: colX2, img: av2, name: c.challenged_name, score: c.challenged_score, won: challengedWon, color: AMBER },
  ];

  players.forEach((p) => {
    const dimmed = !!c.winner_id && !p.won;
    drawAvatar(ctx, p.img, p.x, avCy, avR, p.won ? AMBER : 'rgba(255,255,255,0.25)', p.name, dimmed);
    ctx.save();
    if (dimmed) ctx.globalAlpha = 0.45;
    ctx.font = `900 ${L.nameFont}px ${FONT}`;
    ctx.fillStyle = '#fff';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    setShadow(ctx, 10);
    ctx.fillText(truncate(ctx, (p.name || '').toUpperCase(), maxNameW), p.x, avCy + avR + 50);
    ctx.font = `900 ${L.scoreFont}px ${FONT}`;
    ctx.fillStyle = p.won ? p.color : '#fff';
    setShadow(ctx, 16);
    ctx.fillText(Number(p.score || 0).toLocaleString(es ? 'es' : 'en'), p.x, midY + L.scoreFont / 2 + 10);
    setShadow(ctx, 0);
    ctx.restore();
  });

  // Center VS + goal
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.font = `900 60px ${FONT}`;
  ctx.fillStyle = 'rgba(255,255,255,0.30)';
  ctx.fillText('VS', cx, avCy);
  const goalLabels = es ? { reps: 'REPS', damage: 'DAÑO' } : { reps: 'REPS', damage: 'DAMAGE' };
  ctx.font = `800 24px ${FONT}`;
  ctx.fillStyle = 'rgba(255,255,255,0.55)';
  ctx.fillText((goalLabels[c.goal_type] || c.goal_type || '').toUpperCase(), cx, avCy + 50);
  ctx.font = `800 22px ${FONT}`;
  ctx.fillStyle = 'rgba(255,255,255,0.4)';
  const goalLabel = es ? 'META ' : 'GOAL ';
  ctx.fillText(goalLabel + Number(c.goal_value || 0).toLocaleString(es ? 'es' : 'en'), cx, avCy + 84);

  // Result banner
  ctx.font = `900 44px ${FONT}`;
  const { txt: resultTxt, color: resultColor } = epicResultText(ctx, c, W * 0.82, locale);
  const rW = ctx.measureText(resultTxt).width + 80;
  const rH = 86;
  roundRect(ctx, cx - rW / 2, L.resultY - rH / 2, rW, rH, 22);
  ctx.fillStyle = c.winner_id ? 'rgba(245,158,11,0.14)' : 'rgba(255,255,255,0.08)';
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = c.winner_id ? 'rgba(245,158,11,0.4)' : 'rgba(255,255,255,0.2)';
  ctx.stroke();
  ctx.fillStyle = resultColor;
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(resultTxt, cx, L.resultY + 2);

  // Footer
  ctx.font = `800 26px ${FONT}`;
  ctx.fillStyle = 'rgba(255,255,255,0.55)';
  ctx.textAlign = 'center';
  ctx.fillText(es ? 'ENTRENA · COMPITE · SUBE DE NIVEL' : 'TRAIN · COMPETE · LEVEL UP', cx, L.footerY);

  return canvas;
}

function canvasToBlob(canvas) {
  return new Promise((resolve, reject) => {
    try {
      canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('empty'))), 'image/png', 0.95);
    } catch (e) {
      reject(e);
    }
  });
}

function captionFor(c, i18n) {
  const es = i18n.locale === 'es';
  if (c.winner_id) {
    const challengerWon = c.winner_id === c.challenger_id;
    const wn = challengerWon ? c.challenger_name : c.challenged_name;
    const score = Number(challengerWon ? c.challenger_score : c.challenged_score || 0).toLocaleString('es');
    if (es) {
      if (c.goal_type === 'damage') return `🏆 ${wn} infligió ${score} de daño en Reppy — ${c.challenger_name} ${c.challenger_score} vs ${c.challenged_score} ${c.challenged_name}`;
      if (c.goal_type === 'reps') return `🏆 ${wn} completó ${score} reps en Reppy — ${c.challenger_name} ${c.challenger_score} vs ${c.challenged_score} ${c.challenged_name}`;
      return `🏆 ${wn} domina el reto en Reppy — ${c.challenger_name} ${c.challenger_score} vs ${c.challenged_score} ${c.challenged_name}`;
    }
    if (c.goal_type === 'damage') return `🏆 ${wn} dealt ${score} damage on Reppy — ${c.challenger_name} ${c.challenger_score} vs ${c.challenged_score} ${c.challenged_name}`;
    if (c.goal_type === 'reps') return `🏆 ${wn} completed ${score} reps on Reppy — ${c.challenger_name} ${c.challenger_score} vs ${c.challenged_score} ${c.challenged_name}`;
    return `🏆 ${wn} dominated the challenge on Reppy — ${c.challenger_name} ${c.challenger_score} vs ${c.challenged_score} ${c.challenged_name}`;
  }
  return i18n.locale === 'es'
    ? `⚔️ Empate en Reppy — ${c.challenger_name} ${c.challenger_score} - ${c.challenged_score} ${c.challenged_name}`
    : `⚔️ Draw on Reppy — ${c.challenger_name} ${c.challenger_score} - ${c.challenged_score} ${c.challenged_name}`;
}

export function useChallengeShare() {
  const notificationStore = useNotificationStore();
  const i18n = useI18nStore();
  const generating = ref(false);

  async function share(c, format, bgGif) {
    if (generating.value || !c) return;
    generating.value = true;
    try {
      if (document.fonts?.ready) await document.fonts.ready;
      const [bgImg, av1, av2] = await Promise.all([
        loadImage(bgGif, false),
        loadImage(c.challenger_avatar, true),
        loadImage(c.challenged_avatar, true),
      ]);

      const canvas = renderCard({ c, format, bgImg, av1, av2, locale: i18n.locale });
      const blob = await canvasToBlob(canvas);
      const file = new File([blob], 'reppy-reto.png', { type: 'image/png' });
      const caption = captionFor(c, i18n);
      const url = (typeof window !== 'undefined' && window.location?.origin) || '';

      if (navigator.canShare && navigator.canShare({ files: [file] })) {
        await navigator.share({ files: [file], title: 'Reppy', text: `${caption}\n${url}` });
      } else {
        const a = document.createElement('a');
        a.href = URL.createObjectURL(blob);
        a.download = 'reppy-reto.png';
        document.body.appendChild(a);
        a.click();
        a.remove();
        URL.revokeObjectURL(a.href);
        notificationStore.notify(i18n.locale === 'es' ? 'Imagen descargada' : 'Image downloaded', 'success');
      }
    } catch (e) {
      if (e && e.name === 'AbortError') return;
      notificationStore.notify(
        i18n.locale === 'es' ? 'No se pudo generar la imagen' : 'Could not generate image',
        'error'
      );
    } finally {
      generating.value = false;
    }
  }

  return { share, generating };
}
