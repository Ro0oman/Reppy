// Compresión de las fotos de entreno. Se guardan en la BD (Supabase), así que
// manda el peso: se baja calidad y, si hace falta, tamaño hasta caber.
import sharp from 'sharp';

export const MAX_PHOTO_BYTES = 90 * 1024;
const STEPS = [[1080, 60], [1080, 48], [960, 42], [800, 38], [640, 35]];
export const THUMB_SIZE = 400;

export const compressPhoto = async (input) => {
  let output;
  for (const [side, quality] of STEPS) {
    // rotate() aplica la orientación EXIF; al recodificar se descartan los
    // metadatos, incluida la ubicación GPS de las fotos del móvil.
    output = await sharp(input)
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
