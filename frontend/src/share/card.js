import { useI18nStore } from '@/stores/i18n';
import { useNotificationStore } from '@/stores/notification';

// Lienzo de las imágenes que se comparten fuera de Reppy: siempre oscuras, con la letra y
// los colores de «Grafito», las vea quien las vea.
export const COLORS = { back: '#000000', track: '#2a2a2d', line: 'rgba(255, 255, 255, 0.14)', text: '#ffffff', muted: '#a1a1a8', accent: '#0a84ff' };
export const MARGIN = 72;

/** Una imagen ya cargada, o null si no se puede usar. */
export const loadImage = (src) => new Promise((resolve) => {
  if (!src) { resolve(null); return; }
  const image = new Image();
  image.crossOrigin = 'anonymous'; // sin permiso de la otra web, el lienzo no se podría guardar
  image.onload = () => resolve(image);
  image.onerror = () => resolve(null);
  image.src = src;
});

export async function createCard(width, height) {
  // Con el estilo «Ceniza y brasa» Figtree no está cargada: se pide aquí (la «ł», por los nombres que la usan).
  await document.fonts?.load('600 40px Figtree', 'ał').catch(() => {});
  const canvas = Object.assign(document.createElement('canvas'), { width, height });
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = COLORS.back;
  ctx.fillRect(0, 0, width, height);
  ctx.textBaseline = 'alphabetic';

  const setFont = (size, weight) => { ctx.font = `${weight} ${size}px Figtree, system-ui, sans-serif`; };

  /** Una línea de texto. Si no cabe en `max` encoge hasta `min` y, si aun así no cabe, se corta. */
  const text = (value, x, y, { size = 36, weight = 400, color = COLORS.text, align = 'left', max = width - MARGIN * 2, min = size } = {}) => {
    let content = String(value);
    let fitted = size;
    setFont(fitted, weight);
    while (fitted > min && ctx.measureText(content).width > max) setFont(fitted -= 2, weight);
    while (content.length > 1 && ctx.measureText(content).width > max) content = `${content.replace(/…$/, '').slice(0, -1).trimEnd()}…`;
    ctx.fillStyle = color;
    ctx.textAlign = align;
    ctx.fillText(content, x, y);
    return ctx.measureText(content).width;
  };

  const box = (x, y, w, h, radius, color) => {
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, radius);
    ctx.fillStyle = color;
    ctx.fill();
  };

  const bar = (x, y, w, percent, color = COLORS.accent) => {
    const filled = Math.max(0, Math.min(100, percent)) / 100 * w;
    box(x, y, w, 12, 6, COLORS.track);
    if (filled > 0) box(x, y, Math.max(12, filled), 12, 6, color);
  };

  /** Foto redonda, o la inicial de quien no tiene. */
  const avatar = (image, name, cx, cy, radius) => {
    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, radius, 0, Math.PI * 2);
    ctx.fillStyle = COLORS.track;
    ctx.fill();
    ctx.clip();
    if (image) {
      const scale = (radius * 2) / Math.min(image.width, image.height);
      ctx.drawImage(image, cx - image.width * scale / 2, cy - image.height * scale / 2, image.width * scale, image.height * scale);
    }
    ctx.restore();
    if (!image) text([...(name || '?').trim()][0]?.toUpperCase() ?? '?', cx, cy + radius * 0.34, { size: Math.round(radius * 0.95), weight: 600, align: 'center' });
  };

  /** Ilustración a sangre que se funde con el fondo. `focus`: qué parte no se corta («50% 20%»). */
  const scene = (image, bottom, focus = '50% 50%') => {
    if (image) {
      const [fx, fy] = focus.split(' ').map((part) => parseFloat(part) / 100);
      const scale = Math.max(width / image.width, bottom / image.height);
      ctx.save();
      ctx.beginPath();
      ctx.rect(0, 0, width, bottom);
      ctx.clip();
      ctx.drawImage(image, (width - image.width * scale) * fx, (bottom - image.height * scale) * fy, image.width * scale, image.height * scale);
      ctx.restore();
    }
    const shade = (from, to, stops) => {
      const gradient = ctx.createLinearGradient(0, from, 0, to);
      stops.forEach((alpha, i) => gradient.addColorStop(i / (stops.length - 1), `rgba(0, 0, 0, ${alpha})`));
      ctx.fillStyle = gradient;
      ctx.fillRect(0, from, width, to - from + 1);
    };
    shade(0, 280, [0.65, 0]); // para que se lea la marca
    shade(bottom * 0.45, bottom, [0, 0.55, 1]);
  };

  const brand = (y) => {
    box(MARGIN, y, 76, 76, 18, COLORS.accent);
    text('R', MARGIN + 38, y + 54, { size: 46, weight: 700, align: 'center' });
    text('Reppy', MARGIN + 98, y + 54, { size: 46, weight: 700 });
  };
  const footer = (y) => text('reppy.romandev.app', MARGIN, y, { size: 32, color: COLORS.muted });

  const toFile = async (name) => {
    const blob = await new Promise((resolve) => { canvas.toBlob(resolve, 'image/png'); });
    if (!blob) throw new Error('El lienzo no se ha podido guardar');
    return new File([blob], name, { type: 'image/png' });
  };

  return { ctx, width, height, text, box, bar, avatar, scene, brand, footer, toFile };
}

export const download = (file) => {
  const link = document.createElement('a');
  link.href = URL.createObjectURL(file);
  link.download = file.name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 1000);
};

/** Abre el menú de compartir del móvil o, si no lo hay, descarga la imagen. */
export async function shareFile(file, text) {
  if (navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file], title: 'Reppy', text });
      return;
    } catch (error) {
      if (error?.name === 'AbortError') return; // ha cerrado el menú
    }
  }
  download(file);
  useNotificationStore().notify(useI18nStore().t('share_image_saved'), 'success');
}
