export interface CompressedImageResult {
  file: File;
  originalBytes: number;
  compressedBytes: number;
}

const MAX_DIMENSION = 1600;
const TARGET_MAX_BYTES = 320 * 1024; // ~320 KB for crisp high-res WebP without bloat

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

/**
 * Compresses product/banner images client-side using high-quality bicubic
 * downscaling (max 1600px) + WebP encoding at 0.86->0.76 quality so photos
 * remain razor-sharp with minimal storage footprint.
 */
export async function compressImageHighQuality(
  file: File
): Promise<CompressedImageResult> {
  const originalBytes = file.size;

  // Leave SVGs or already tiny (< 110 KB) WebP/JPEG files untouched
  if (
    file.type === "image/svg+xml" ||
    (file.size <= 110 * 1024 &&
      (file.type === "image/webp" || file.type === "image/jpeg"))
  ) {
    return { file, originalBytes, compressedBytes: file.size };
  }

  try {
    const img = await loadImageElement(file);
    const srcW = img.naturalWidth || img.width;
    const srcH = img.naturalHeight || img.height;
    if (!srcW || !srcH) {
      return { file, originalBytes, compressedBytes: file.size };
    }

    const scale = Math.min(1, MAX_DIMENSION / Math.max(srcW, srcH));
    const dstW = Math.max(1, Math.round(srcW * scale));
    const dstH = Math.max(1, Math.round(srcH * scale));

    const canvas = document.createElement("canvas");
    canvas.width = dstW;
    canvas.height = dstH;

    const ctx = canvas.getContext("2d");
    if (!ctx) {
      return { file, originalBytes, compressedBytes: file.size };
    }

    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(img, 0, 0, dstW, dstH);

    const qualities = [0.86, 0.8, 0.74];
    let bestBlob: Blob | null = null;

    for (const q of qualities) {
      const webpBlob = await canvasToBlob(canvas, "image/webp", q);
      if (webpBlob && webpBlob.size > 0) {
        bestBlob = webpBlob;
        if (webpBlob.size <= TARGET_MAX_BYTES) break;
      }
    }

    if (!bestBlob) {
      bestBlob = await canvasToBlob(canvas, "image/jpeg", 0.84);
    }

    if (!bestBlob || bestBlob.size >= originalBytes) {
      return { file, originalBytes, compressedBytes: file.size };
    }

    const ext = bestBlob.type === "image/webp" ? "webp" : "jpg";
    const baseName = file.name.replace(/\.[^.]+$/, "") || "product";
    const compressedFile = new File([bestBlob], `${baseName}.${ext}`, {
      type: bestBlob.type,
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
