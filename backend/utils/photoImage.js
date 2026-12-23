// Compresión de las fotos de entreno. Se guardan en la BD (Supabase), así que
// manda el peso: se baja calidad y, si hace falta, tamaño hasta caber.
import sharp from 'sharp';

// Una foto de móvil ronda los 50 MP. Un fichero pequeño puede declarar muchísimos más y dejar
// al servidor sin memoria al abrirlo, así que lo que pase de ahí se rechaza.
const INPUT = { limitInputPixels: 50_000_000 };

/** Bytes de una imagen en base64 («data:image/png;base64,…»), o null si no lo es. */
export const decodeDataUrl = (value) => (
  typeof value === 'string' && /^data:image\/[\w.+-]+;base64,/.test(value)
    ? Buffer.from(value.slice(value.indexOf(',') + 1), 'base64')
    : null
);

/** Recorta una imagen a `width`×`height` y la devuelve como data URL en WebP. */
export const toCoverDataUrl = async (image, width, height) => {
  const output = await sharp(image, INPUT).rotate().resize(width, height, { fit: 'cover' }).webp({ quality: 70 }).toBuffer();
  return `data:image/webp;base64,${output.toString('base64')}`;
};

export const MAX_PHOTO_BYTES = 90 * 1024;
const STEPS = [[1080, 60], [1080, 48], [960, 42], [800, 38], [640, 35]];
export const THUMB_SIZE = 400;

export const compressPhoto = async (input) => {
  let output;
  for (const [side, quality] of STEPS) {
    // rotate() aplica la orientación EXIF; al recodificar se descartan los
    // metadatos, incluida la ubicación GPS de las fotos del móvil.
    output = await sharp(input, INPUT)
      .rotate()
      .resize(side, side, { fit: 'inside', withoutEnlargement: true })
      .webp({ quality, effort: 5, smartSubsample: true })
      .toBuffer();
    if (output.length <= MAX_PHOTO_BYTES) break;
  }
  return output;
};

// Las miniaturas no se guardan en la BD: se generan al pedirlas y se quedan en
// memoria (las más antiguas salen primero).
const cache = new Map();
const CACHE_LIMIT = 300;

export const cachedThumb = (token) => cache.get(token);

export const makeThumb = async (token, image) => {
  const thumb = await sharp(image)
    .resize(THUMB_SIZE, THUMB_SIZE, { fit: 'cover', withoutEnlargement: true })
    .webp({ quality: 50 })
    .toBuffer();
  cache.set(token, thumb);
  if (cache.size > CACHE_LIMIT) cache.delete(cache.keys().next().value);
  return thumb;
};

export const forgetThumb = (token) => cache.delete(token);
