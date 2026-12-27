import { NextResponse } from "next/server";
import { isAdminAuthenticated } from "@/lib/auth";

const ALLOWED_TYPES = new Set([
  "image/jpeg",
  "image/jpg",
  "image/png",
  "image/webp",
  "image/svg+xml",
  "image/heic",
  "image/heif",
]);
const ALLOWED_EXTENSIONS = /\.(jpe?g|png|webp|svg|heic|heif)$/i;
const MAX_CLOUDINARY_BYTES = 8 * 1024 * 1024; // 8MB
const MAX_INLINE_BYTES = 2 * 1024 * 1024; // 2MB safe DB inline limit

export async function POST(req: Request) {
  if (!(await isAdminAuthenticated())) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const formData = await req.formData();
    const file = formData.get("file");

    if (!(file instanceof File)) {
      return NextResponse.json({ error: "No file uploaded" }, { status: 400 });
    }
    const normalizedType = (file.type || "").toLowerCase();
    const hasValidType = ALLOWED_TYPES.has(normalizedType);
    const hasValidExt = ALLOWED_EXTENSIONS.test(file.name || "");
    if (!hasValidType && !(normalizedType === "" && hasValidExt)) {
      return NextResponse.json(
        { error: "Only JPG, PNG, WebP, HEIC, or SVG images are allowed." },
        { status: 400 }
      );
    }

    const cloudName = process.env.CLOUDINARY_CLOUD_NAME;
    const uploadPreset = process.env.CLOUDINARY_UPLOAD_PRESET;

    // 1. Serverless Cloud Storage (Cloudinary) when configured
    if (cloudName && uploadPreset) {
      if (file.size > MAX_CLOUDINARY_BYTES) {
        return NextResponse.json(
          { error: "File exceeds 5MB limit." },
          { status: 400 }
        );
      }

      const cloudForm = new FormData();
      cloudForm.append("file", file);
      cloudForm.append("upload_preset", uploadPreset);
      cloudForm.append("folder", "anvi-products");

      const cloudRes = await fetch(
        `https://api.cloudinary.com/v1_1/${encodeURIComponent(
          cloudName
        )}/image/upload`,
        { method: "POST", body: cloudForm }
      );

      if (!cloudRes.ok) {
        return NextResponse.json(
          { error: "Cloud image upload failed." },
          { status: 502 }
        );
      }

      const cloudData = (await cloudRes.json()) as { secure_url?: string };
      if (!cloudData.secure_url) {
        return NextResponse.json(
          { error: "Cloud storage did not return a URL." },
          { status: 502 }
        );
      }

      return NextResponse.json(
        { url: cloudData.secure_url, storage: "cloudinary" },
        { status: 201 }
      );
    }

    // 2. Stateless zero-config fallback (base64 Data URI — no local disk writes)
    if (file.size > MAX_INLINE_BYTES) {
      return NextResponse.json(
        {
          error:
            "Without Cloudinary configured, serverless inline images must be under 500KB (use compressed WebP/SVG or configure CLOUDINARY_CLOUD_NAME).",
        },
        { status: 400 }
      );
    }

    const bytes = await file.arrayBuffer();
    const b64 = Buffer.from(bytes).toString("base64");
    const mime =
      normalizedType && normalizedType !== ""
        ? normalizedType
        : "image/jpeg";
    const dataUri = `data:${mime};base64,${b64}`;

    return NextResponse.json(
      { url: dataUri, storage: "inline-data-uri" },
      { status: 201 }
    );
  } catch (err) {
    console.error("Serverless upload error:", err);
    return NextResponse.json({ error: "Upload failed" }, { status: 500 });
  }
}
