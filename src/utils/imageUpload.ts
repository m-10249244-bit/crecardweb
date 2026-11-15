const IMAGE_EXT_RE = /\.(png|jpe?g|webp|gif|bmp|avif|svg)$/i;

export async function processImageFileUpload(
  file: File,
  maxWidth = 640,
  quality = 0.82
): Promise<string> {
  const isImageMime = file.type.startsWith('image/');
  const isImageExt = IMAGE_EXT_RE.test(file.name || '');
  if (!isImageMime && !isImageExt) {
    throw new Error('Please choose a PNG, JPG, or WebP image file.');
  }
  if (file.size > 15 * 1024 * 1024) {
    throw new Error('Image file must be smaller than 15 MB.');
  }

  const rawDataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error('Failed to read selected file.'));
    reader.readAsDataURL(file);
  });

  if (typeof document === 'undefined') {
    return rawDataUrl;
  }

  return await new Promise<string>((resolve) => {
    const img = new Image();
    img.onload = () => {
      const renderTransparent = (wLimit: number, q: number): string => {
        const scale = img.width > wLimit ? wLimit / img.width : 1;
        const targetW = Math.max(1, Math.round(img.width * scale));
        const targetH = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement('canvas');
        canvas.width = targetW;
        canvas.height = targetH;
        const ctx = canvas.getContext('2d');
        if (!ctx) return rawDataUrl;
        ctx.clearRect(0, 0, targetW, targetH);
        ctx.drawImage(img, 0, 0, targetW, targetH);
        const webp = canvas.toDataURL('image/webp', q);
        if (webp.startsWith('data:image/webp')) {
          return webp;
        }
        return canvas.toDataURL('image/png');
      };

      const renderOpaqueJpeg = (wLimit: number, q: number): string => {
        const scale = img.width > wLimit ? wLimit / img.width : 1;
        const targetW = Math.max(1, Math.round(img.width * scale));
        const targetH = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement('canvas');
        canvas.width = targetW;
        canvas.height = targetH;
        const ctx = canvas.getContext('2d');
        if (!ctx) return rawDataUrl;
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(0, 0, targetW, targetH);
        ctx.drawImage(img, 0, 0, targetW, targetH);
        return canvas.toDataURL('image/jpeg', q);
      };

      let hasAlpha = false;
      try {
        const probeW = Math.min(256, Math.max(1, img.width));
        const probeH = Math.max(
          1,
          Math.round((img.height / Math.max(1, img.width)) * probeW)
        );
        const probeCanvas = document.createElement('canvas');
        probeCanvas.width = probeW;
        probeCanvas.height = probeH;
        const probeCtx = probeCanvas.getContext('2d');
        if (probeCtx) {
          probeCtx.clearRect(0, 0, probeW, probeH);
          probeCtx.drawImage(img, 0, 0, probeW, probeH);
          const pixels = probeCtx.getImageData(0, 0, probeW, probeH).data;
          for (let i = 3; i < pixels.length; i += 4) {
            if (pixels[i] < 250) {
              hasAlpha = true;
              break;
            }
          }
        }
      } catch {
        hasAlpha = false;
      }

      if (hasAlpha) {
        let result = renderTransparent(maxWidth, Math.max(0.84, quality));
        if (result.length > 420000) {
          result = renderTransparent(520, 0.78);
        }
        if (result.length > 620000) {
          result = renderTransparent(400, 0.7);
        }
        if (result.length > 800000) {
          result = renderTransparent(300, 0.6);
        }
        const chosen =
          rawDataUrl.length <= 450000 &&
          (rawDataUrl.startsWith('data:image/png') ||
            rawDataUrl.startsWith('data:image/webp') ||
            rawDataUrl.startsWith('data:image/svg'))
            ? rawDataUrl
            : result;
        resolve(chosen);
        return;
      }

      let result = renderOpaqueJpeg(maxWidth, quality);
      if (result.length > 360000) {
        result = renderOpaqueJpeg(480, 0.72);
      }
      if (result.length > 500000) {
        result = renderOpaqueJpeg(360, 0.65);
      }
      if (result.length > 800000) {
        result = renderOpaqueJpeg(280, 0.55);
      }
      const chosen =
        result.length < rawDataUrl.length || rawDataUrl.length > 450000
          ? result
          : rawDataUrl;
      resolve(chosen);
    };
    img.onerror = () => resolve(rawDataUrl);
    img.src = rawDataUrl;
  });
}
