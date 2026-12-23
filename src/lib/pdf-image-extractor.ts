export interface ExtractedPdfProductImage {
  pageNumber: number;
  itemCode: string;
  imageDataUrl: string;
  width: number;
  height: number;
  matchedExisting: boolean;
}

interface PositionedCode {
  code: string;
  x: number;
  y: number;
  matchedExisting: boolean;
}

interface ExtractedImageBox {
  x: number;
  y: number;
  width: number;
  height: number;
  dataUrl: string;
}

function multiplyMatrix(m1: number[], m2: number[]): number[] {
  return [
    m1[0] * m2[0] + m1[2] * m2[1],
    m1[1] * m2[0] + m1[3] * m2[1],
    m1[0] * m2[2] + m1[2] * m2[3],
    m1[1] * m2[2] + m1[3] * m2[3],
    m1[0] * m2[4] + m1[2] * m2[5] + m1[4],
    m1[1] * m2[4] + m1[3] * m2[5] + m1[5],
  ];
}

function encodeHighQualityCanvas(canvas: HTMLCanvasElement): string {
  const maxDim = 960;
  let targetCanvas = canvas;
  if (canvas.width > maxDim || canvas.height > maxDim) {
    const ratio =
      canvas.width > canvas.height
        ? maxDim / canvas.width
        : maxDim / canvas.height;
    const resized = document.createElement("canvas");
    resized.width = Math.round(canvas.width * ratio);
    resized.height = Math.round(canvas.height * ratio);
    const rCtx = resized.getContext("2d");
    if (rCtx) {
      rCtx.imageSmoothingEnabled = true;
      rCtx.imageSmoothingQuality = "high";
      rCtx.drawImage(canvas, 0, 0, resized.width, resized.height);
      targetCanvas = resized;
    }
  }

  const webp = targetCanvas.toDataURL("image/webp", 0.8);
  if (webp.startsWith("data:image/webp") && webp.length < 180_000) {
    return webp;
  }
  const compactWebp = targetCanvas.toDataURL("image/webp", 0.7);
  if (compactWebp.startsWith("data:image/webp") && compactWebp.length < 280_000) {
    return compactWebp;
  }
  const jpg = targetCanvas.toDataURL("image/jpeg", 0.76);
  if (jpg.length < 480_000) return jpg;
  return targetCanvas.toDataURL("image/jpeg", 0.78);
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function pdfImgToDataUrl(imgObj: any): {
  dataUrl: string;
  width: number;
  height: number;
} | null {
  if (!imgObj) return null;
  const width: number = imgObj.width || imgObj.bitmap?.width || 0;
  const height: number = imgObj.height || imgObj.bitmap?.height || 0;
  if (width < 80 || height < 80) return null;

  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;

  if (imgObj.bitmap) {
    ctx.drawImage(imgObj.bitmap, 0, 0);
    return { dataUrl: encodeHighQualityCanvas(canvas), width, height };
  }

  const data: Uint8ClampedArray | Uint8Array | undefined = imgObj.data;
  if (!data) return null;

  const imgData = ctx.createImageData(width, height);
  const pixelCount = width * height;

  if (data.length === pixelCount * 4) {
    imgData.data.set(data);
  } else if (data.length === pixelCount * 3) {
    for (let i = 0, j = 0; i < data.length; i += 3, j += 4) {
      imgData.data[j] = data[i];
      imgData.data[j + 1] = data[i + 1];
      imgData.data[j + 2] = data[i + 2];
      imgData.data[j + 3] = 255;
    }
  } else if (data.length === pixelCount) {
    for (let i = 0, j = 0; i < data.length; i++, j += 4) {
      imgData.data[j] = data[i];
      imgData.data[j + 1] = data[i];
      imgData.data[j + 2] = data[i];
      imgData.data[j + 3] = 255;
    }
  } else {
    return null;
  }

  ctx.putImageData(imgData, 0, 0);
  return { dataUrl: encodeHighQualityCanvas(canvas), width, height };
}

export async function extractImagesAndCodesFromPdf(
  file: File,
  knownCodes: string[],
  onProgress?: (page: number, total: number) => void
): Promise<ExtractedPdfProductImage[]> {
  const pdfjs = await import("pdfjs-dist");
  pdfjs.GlobalWorkerOptions.workerSrc = "/pdf.worker.min.mjs";

  const arrayBuffer = await file.arrayBuffer();
  const pdf = await pdfjs.getDocument({ data: arrayBuffer }).promise;

  const normalizedKnown = knownCodes
    .map((c) => c.trim().toUpperCase())
    .filter(Boolean)
    .sort((a, b) => b.length - a.length);

  const results: ExtractedPdfProductImage[] = [];
  const codePattern = /\b[A-Z]{2,8}[-_]?\d{1,6}[A-Z]?\b/g;

  for (let pageNum = 1; pageNum <= pdf.numPages; pageNum++) {
    onProgress?.(pageNum, pdf.numPages);
    const page = await pdf.getPage(pageNum);

    // 1. Collect text items & locate product codes with (x, y)
    const textContent = await page.getTextContent();
    const foundCodes: PositionedCode[] = [];
    const seenCodeAtPos = new Set<string>();

    // Group nearby text items on same line to handle split tokens like "ANV" + "-101"
    const rawItems = (
      textContent.items as Array<{
        str?: string;
        transform?: number[];
      }>
    ).filter((it) => it.str && it.str.trim().length > 0 && it.transform);

    for (const item of rawItems) {
      const upper = (item.str || "").toUpperCase();
      const x = item.transform![4];
      const y = item.transform![5];

      let matched = false;
      for (const kc of normalizedKnown) {
        if (upper.includes(kc)) {
          const key = `${kc}@${Math.round(x / 10)}:${Math.round(y / 10)}`;
          if (!seenCodeAtPos.has(key)) {
            seenCodeAtPos.add(key);
            foundCodes.push({ code: kc, x, y, matchedExisting: true });
          }
          matched = true;
          break;
        }
      }

      if (!matched) {
        const matches = upper.match(codePattern);
        if (matches) {
          for (const m of matches) {
            const key = `${m}@${Math.round(x / 10)}:${Math.round(y / 10)}`;
            if (!seenCodeAtPos.has(key)) {
              seenCodeAtPos.add(key);
              foundCodes.push({
                code: m,
                x,
                y,
                matchedExisting: normalizedKnown.includes(m),
              });
            }
          }
        }
      }
    }

    if (foundCodes.length === 0) continue;

    // 2. Extract embedded high-res images directly from operator list
    const opList = await page.getOperatorList();
    const OPS = pdfjs.OPS;
    let ctm = [1, 0, 0, 1, 0, 0];
    const ctmStack: number[][] = [];
    const extractedImages: ExtractedImageBox[] = [];

    for (let i = 0; i < opList.fnArray.length; i++) {
      const fn = opList.fnArray[i];
      const args = opList.argsArray[i];

      if (fn === OPS.save) {
        ctmStack.push([...ctm]);
      } else if (fn === OPS.restore) {
        ctm = ctmStack.pop() || [1, 0, 0, 1, 0, 0];
      } else if (fn === OPS.transform) {
        ctm = multiplyMatrix(ctm, args as number[]);
      } else if (fn === OPS.paintImageXObject && args?.[0]) {
        const objId = args[0] as string;
        try {
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          const imgObj = await new Promise<any>((resolve) => {
            try {
              if (page.objs.has(objId)) {
                resolve(page.objs.get(objId));
              } else {
                page.objs.get(objId, resolve);
              }
            } catch {
              resolve(null);
            }
          });
          const encoded = pdfImgToDataUrl(imgObj);
          if (encoded) {
            extractedImages.push({
              x: ctm[4] + ctm[0] / 2,
              y: ctm[5] + ctm[3] / 2,
              width: encoded.width,
              height: encoded.height,
              dataUrl: encoded.dataUrl,
            });
          }
        } catch {
          // skip unreadable image object
        }
      } else if (fn === OPS.paintInlineImageXObject && args?.[0]) {
        const encoded = pdfImgToDataUrl(args[0]);
        if (encoded) {
          extractedImages.push({
            x: ctm[4] + ctm[0] / 2,
            y: ctm[5] + ctm[3] / 2,
            width: encoded.width,
            height: encoded.height,
            dataUrl: encoded.dataUrl,
          });
        }
      }
    }

    // 3. Fallback: if page has 1 code and 0 embedded image objects, render full page at 2x HD
    if (extractedImages.length === 0 && foundCodes.length >= 1) {
      const viewport = page.getViewport({ scale: 2.0 });
      const canvas = document.createElement("canvas");
      canvas.width = viewport.width;
      canvas.height = viewport.height;
      const ctx = canvas.getContext("2d");
      if (ctx) {
        await page.render({ canvasContext: ctx, viewport, canvas }).promise;
        extractedImages.push({
          x: viewport.width / 2,
          y: viewport.height / 2,
          width: canvas.width,
          height: canvas.height,
          dataUrl: encodeHighQualityCanvas(canvas),
        });
      }
    }

    if (extractedImages.length === 0) continue;

    // 4. Greedy nearest-neighbor matching between codes and extracted images on this page
    const usedImages = new Set<number>();
    const pairs: {
      codeIdx: number;
      imgIdx: number;
      dist: number;
    }[] = [];

    for (let c = 0; c < foundCodes.length; c++) {
      for (let m = 0; m < extractedImages.length; m++) {
        const dx = foundCodes[c].x - extractedImages[m].x;
        const dy = foundCodes[c].y - extractedImages[m].y;
        pairs.push({ codeIdx: c, imgIdx: m, dist: Math.hypot(dx, dy) });
      }
    }
    pairs.sort((a, b) => a.dist - b.dist);

    const assignedCodes = new Set<number>();
    for (const pair of pairs) {
      if (assignedCodes.has(pair.codeIdx) || usedImages.has(pair.imgIdx)) {
        continue;
      }
      assignedCodes.add(pair.codeIdx);
      usedImages.add(pair.imgIdx);

      const codeObj = foundCodes[pair.codeIdx];
      const imgObj = extractedImages[pair.imgIdx];
      results.push({
        pageNumber: pageNum,
        itemCode: codeObj.code,
        imageDataUrl: imgObj.dataUrl,
        width: imgObj.width,
        height: imgObj.height,
        matchedExisting: codeObj.matchedExisting,
      });
    }
  }

  return results;
}
