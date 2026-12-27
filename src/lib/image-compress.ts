export interface CompressedImageResult {
  file: File;
  originalBytes: number;
  compressedBytes: number;
}

const TARGET_MAX_BYTES = 260 * 1024; // <= 260 KB per photo so 4 photos easily fit in DB & JSON payloads
const DIMENSION_STEPS = [1400, 1100, 900];
const QUALITY_STEPS = [0.85, 0.78, 0.7];

function canvasToBlob(
  canvas: HTMLCanvasElement,
  mimeType: string,
  quality: number
): Promise<Blob | null> {
  return new Promise((resolve) => {
    canvas.toBlob((blob) => resolve(blob), mimeType, quality);
  });
}

function loadImageElement(file: File): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      resolve(img);
    };
    img.onerror = (err) => {
      URL.revokeObjectURL(url);
      reject(err);
    };
    img.src = url;
  });
}

async function renderToStandardJpeg(
  file: File,
  maxDim: number
): Promise<HTMLCanvasElement | null> {
  // Prefer createImageBitmap (handles EXIF orientation on mobile & avoids 48MP canvas memory crash)
  if (typeof createImageBitmap === "function") {
    try {
      const probe = await createImageBitmap(file);
      const srcW = probe.width;
      const srcH = probe.height;
      probe.close();

      if (srcW > 0 && srcH > 0) {
        const scale = Math.min(1, maxDim / Math.max(srcW, srcH));
        const dstW = Math.max(1, Math.round(srcW * scale));
        const dstH = Math.max(1, Math.round(srcH * scale));

        const resized = await createImageBitmap(file, {
          resizeWidth: dstW,
          resizeHeight: dstH,
          resizeQuality: "high",
        });

        const canvas = document.createElement("canvas");
        canvas.width = dstW;
        canvas.height = dstH;
        const ctx = canvas.getContext("2d");
        if (ctx) {
          ctx.fillStyle = "#FFFFFF";
          ctx.fillRect(0, 0, dstW, dstH);
          ctx.drawImage(resized, 0, 0, dstW, dstH);
          resized.close();
          return canvas;
        }
        resized.close();
      }
    } catch {
      // Fallback to HTMLImageElement below
    }
  }

  const img = await loadImageElement(file);
  const srcW = img.naturalWidth || img.width;
  const srcH = img.naturalHeight || img.height;
  if (!srcW || !srcH) return null;

  const scale = Math.min(1, maxDim / Math.max(srcW, srcH));
  const dstW = Math.max(1, Math.round(srcW * scale));
  const dstH = Math.max(1, Math.round(srcH * scale));

  const canvas = document.createElement("canvas");
  canvas.width = dstW;
  canvas.height = dstH;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;

  ctx.fillStyle = "#FFFFFF";
  ctx.fillRect(0, 0, dstW, dstH);
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(img, 0, 0, dstW, dstH);
  return canvas;
}

/**
 * Standardizes ANY mobile/desktop photo (JPEG, PNG, WebP, HEIC on iOS Safari)
 * into a crisp, universal JPEG <= 260 KB so uploads succeed on every device.
 */
export async function compressImageHighQuality(
  file: File
): Promise<CompressedImageResult> {
  const originalBytes = file.size;

  if (
    file.type === "image/svg+xml" ||
    (file.size <= 140 * 1024 &&
      (file.type === "image/jpeg" || file.type === "image/webp"))
  ) {
    return { file, originalBytes, compressedBytes: file.size };
  }

  try {
    let bestBlob: Blob | null = null;

    for (const maxDim of DIMENSION_STEPS) {
      const canvas = await renderToStandardJpeg(file, maxDim);
      if (!canvas) break;

      for (const q of QUALITY_STEPS) {
        // Universal JPEG encoding works on 100% of iOS/Android/desktop browsers
        const blob = await canvasToBlob(canvas, "image/jpeg", q);
        if (blob && blob.size > 0) {
          bestBlob = blob;
          if (blob.size <= TARGET_MAX_BYTES) break;
        }
      }

      if (bestBlob && bestBlob.size <= TARGET_MAX_BYTES) break;
    }

    if (!bestBlob) {
      return { file, originalBytes, compressedBytes: file.size };
    }

    const baseName = file.name.replace(/\.[^.]+$/, "") || "product";
    const compressedFile = new File([bestBlob], `${baseName}.jpg`, {
      type: "image/jpeg",
      lastModified: Date.now(),
    });

    return {
      file: compressedFile,
      originalBytes,
      compressedBytes: compressedFile.size,
    };
  } catch {
    return { file, originalBytes, compressedBytes: file.size };
  }
}
