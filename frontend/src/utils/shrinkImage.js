/** Reduce una foto en el navegador antes de subirla: menos datos móviles y menos trabajo para el
 *  servidor. `source` es un fichero o algo que se puede dibujar. Falla si no es una imagen. */
export async function shrinkImage(source, maxSide, { type = 'image/webp', quality = 0.8 } = {}) {
  const image = source instanceof Blob ? await createImageBitmap(source, { imageOrientation: 'from-image' }) : source;
  const scale = Math.min(1, maxSide / Math.max(image.width, image.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(image.width * scale);
  canvas.height = Math.round(image.height * scale);
  canvas.getContext('2d').drawImage(image, 0, 0, canvas.width, canvas.height);
  return canvas.toDataURL(type, quality);
}
