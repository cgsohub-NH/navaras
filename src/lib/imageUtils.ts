/**
 * Compresses an image File into a bounded JPEG data URL suitable for Firestore storage.
 * Iteratively lowers dimensions/quality until the resulting string length fits maxChars.
 */
export async function compressImageDataUrl(
  file: File,
  options: { maxWidth?: number; maxHeight?: number; maxChars?: number } = {}
): Promise<string> {
  const { maxWidth = 640, maxHeight = 640, maxChars = 19000 } = options;

  if (!file.type.startsWith('image/')) {
    throw new Error('Please select a valid image file (PNG, JPG, or WebP).');
  }
  if (file.size > 10 * 1024 * 1024) {
    throw new Error('Image file must be smaller than 10 MB.');
  }

  const dataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error('Failed to read image file.'));
    reader.readAsDataURL(file);
  });

  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const el = new Image();
    el.onload = () => resolve(el);
    el.onerror = () => reject(new Error('Unable to decode image.'));
    el.src = dataUrl;
  });

  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas compression is unavailable in this browser.');

  let scale = Math.min(1, maxWidth / img.width, maxHeight / img.height);
  let quality = 0.78;
  let result = '';

  for (let attempt = 0; attempt < 8; attempt++) {
    const w = Math.max(48, Math.round(img.width * scale));
    const h = Math.max(48, Math.round(img.height * scale));
    canvas.width = w;
    canvas.height = h;
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, w, h);
    ctx.drawImage(img, 0, 0, w, h);
    result = canvas.toDataURL('image/jpeg', quality);
    if (result.length <= maxChars) return result;
    if (quality > 0.42) {
      quality -= 0.12;
    } else {
      scale *= 0.78;
    }
  }

  if (result.length > maxChars) {
    throw new Error('Image is still too complex to store compactly. Please choose a smaller photo.');
  }
  return result;
}
