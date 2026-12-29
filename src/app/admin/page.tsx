"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  Download,
  FileSpreadsheet,
  Lock,
  LogOut,
  Mail,
  Package,
  Plus,
  Scissors,
  Settings,
  ShoppingCart,
  Sparkles,
  Tag,
  Trash2,
  Upload,
} from "lucide-react";
import { compressImageHighQuality } from "@/lib/image-compress";
import { parseExtraImages } from "@/lib/product-images";
import { COURIER_OPTIONS } from "@/lib/couriers";
import { parseProductShippingOverride } from "@/lib/shipping";
import {
  DEFAULT_CATEGORY_SHIPPING_RATES,
  type CategoryShippingRatesMap,
} from "@/config/store";
import { formatINR } from "@/lib/format";
import { useStoreConfig } from "@/components/StoreConfigProvider";
import type { StoreProduct } from "@/components/StorefrontClient";
import { getSubCategoriesForCategory } from "@/config/saree-subcategories";
import {
  extractImagesAndCodesFromPdf,
  type ExtractedPdfProductImage,
} from "@/lib/pdf-image-extractor";

interface EmailLog {
  id: string;
  recipientRole: string;
  toEmail: string;
  subject: string;
  htmlBody: string;
  status: string;
  createdAt: string;
}

interface AdminOrder {
  id: string;
  orderNumber: string;
  status: string;
  courierName?: string;
  trackingNumber?: string;
  trackingNote?: string;
  paymentMethod: string;
  razorpayPaymentId: string | null;
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  shippingAddress?: string;
  city: string;
  state?: string;
  pincode: string;
  totalPaise: number;
  createdAt: string;
  items: {
    id: string;
    itemCode: string;
    productName: string;
    quantity: number;
    lineTotalPaise: number;
  }[];
  emails: EmailLog[];
}

interface AdminOffer {
  id: string;
  title: string;
  description: string;
  bannerUrl: string;
  delaySecs: number;
  expiresAt: string;
  isActive: boolean;
  createdAt: string;
}

interface AdminCustomization {
  id: string;
  customerName: string;
  phone: string;
  email: string;
  itemCode: string;
  productName: string;
  requirements: string;
  status: string;
  createdAt: string;
}

interface AdminCoupon {
  id: string;
  code: string;
  title: string;
  ruleType: string;
  minItems: number;
  minOrderPaise: number;
  discountType: string;
  discountValue: number;
  maxDiscountPaise: number;
  isActive: boolean;
  expiresAt: string | null;
  createdAt: string;
}

const SAMPLE_BILLBOOK_CSV = `Item Code,Item Name,Sale Price,MRP,Current Stock,GST,Category,Description
ANV-201,Jaipur Blue Pottery Mug,649,899,35,12,Home & Living,Hand-painted Jaipur ceramic mug glazed for daily coffee or chai.
ANV-202,Handwoven Khadi Table Runner,1199,1599,20,5,Home & Living,Unbleached organic khadi cotton runner with natural selvedge border.
ANV-101,Kora Handloom Linen Overshirt,3199,4299,28,12,Apparel,Updated stock and seasonal price synced from myBillBook.`;

export default function AdminPage() {
  const activeConfig = useStoreConfig();
  const [authenticated, setAuthenticated] = useState<boolean | null>(null);
  const [password, setPassword] = useState("");
  const [authError, setAuthError] = useState<string | null>(null);

  const [tab, setTab] = useState<
    | "sync"
    | "products"
    | "offers"
    | "coupons"
    | "customizations"
    | "orders"
    | "settings"
  >("sync");
  const [products, setProducts] = useState<StoreProduct[]>([]);
  const [orders, setOrders] = useState<AdminOrder[]>([]);
  const [offers, setOffers] = useState<AdminOffer[]>([]);
  const [coupons, setCoupons] = useState<AdminCoupon[]>([]);
  const [couponForm, setCouponForm] = useState({
    code: "",
    title: "",
    ruleType: "FIRST_ORDER",
    minItems: "2",
    minOrderRupees: "0",
    discountType: "PERCENT",
    discountValue: "10",
    maxDiscountRupees: "0",
    expiresAt: "",
  });
  const [couponMsg, setCouponMsg] = useState<string | null>(null);
  const [savingCoupon, setSavingCoupon] = useState(false);
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [customizations, setCustomizations] = useState<AdminCustomization[]>([]);
  const [selectedEmail, setSelectedEmail] = useState<EmailLog | null>(null);

  const [offerForm, setOfferForm] = useState({
    title: "",
    description: "",
    bannerUrl: "",
    delaySecs: "15",
    days: "1",
    hours: "0",
    minutes: "0",
    seconds: "0",
  });
  const [offerMsg, setOfferMsg] = useState<string | null>(null);
  const [uploadingOfferImage, setUploadingOfferImage] = useState(false);
  const [savingOffer, setSavingOffer] = useState(false);

  // Store Settings (White-label) state
  const [settingsForm, setSettingsForm] = useState({
    storeName: activeConfig.storeName,
    brandFont: activeConfig.brandFont,
    tagline: activeConfig.tagline,
    announcementText: activeConfig.announcementText,
    heroTitle: activeConfig.heroTitle,
    heroHighlight: activeConfig.heroHighlight,
    heroSubtitle: activeConfig.heroSubtitle,
    heroImageUrl: activeConfig.heroImageUrl,
    heroItemCode: activeConfig.heroItemCode,
    heroItemLabel: activeConfig.heroItemLabel,
    navCategories: activeConfig.navCategories.join(", "),
    sampleCodes: activeConfig.sampleCodes.join(", "),
    primaryColor: activeConfig.primaryColor,
    accentColor: activeConfig.accentColor,
    bannerBgColor: activeConfig.bannerBgColor,
    freeShippingRupees: String(Math.round(activeConfig.freeShippingPaise / 100)),
    standardShippingRupees: String(
      Math.round(activeConfig.standardShippingPaise / 100)
    ),
    ownerEmail: activeConfig.ownerEmail,
    supportPhone: activeConfig.supportPhone,
    gstin: activeConfig.gstin,
    aboutUsText: activeConfig.aboutUsText,
    fabricCareText: activeConfig.fabricCareText,
    termsText: activeConfig.termsText,
    shippingDescription: activeConfig.shippingDescription,
    deliveryDescription: activeConfig.deliveryDescription,
    returnsDescription: activeConfig.returnsDescription,
    shippingRates: activeConfig.shippingRates || DEFAULT_CATEGORY_SHIPPING_RATES,
  });
  const [settingsMsg, setSettingsMsg] = useState<string | null>(null);
  const [savingSettings, setSavingSettings] = useState(false);

  // myBillBook CSV Sync state
  const [csvText, setCsvText] = useState("");
  const [syncResult, setSyncResult] = useState<{
    createdCount: number;
    updatedCount: number;
    errors: string[];
  } | null>(null);
  const [syncing, setSyncing] = useState(false);

  // Manual product form
  const [prodForm, setProdForm] = useState({
    itemCode: "",
    name: "",
    category: "Sarees",
    subCategory: "",
    blouseType: "NA",
    stitchingType: "NA",
    pieceType: "NA",
    pantAvailable: false,
    pantPriceRupees: "",
    priceRupees: "",
    mrpRupees: "",
    gstRate: "5",
    stock: "15",
    imageUrl: "",
    extraImages: [] as string[],
    shipHyd: "",
    shipApTs: "",
    shipMetro: "",
    shipNonMetro: "",
    description: "",
    showInCatalog: true,
    isClearance: false,
  });
  const [prodMessage, setProdMessage] = useState<string | null>(null);
  const [uploadingImage, setUploadingImage] = useState(false);

  // PDF Bulk Product Image Upload state
  const [pdfExtracting, setPdfExtracting] = useState(false);
  const [pdfSaving, setPdfSaving] = useState(false);
  const [pdfMessage, setPdfMessage] = useState<string | null>(null);
  const [pdfExtractedItems, setPdfExtractedItems] = useState<
    ExtractedPdfProductImage[]
  >([]);

  const loadDashboardData = useCallback(async () => {
    const [prodRes, ordRes, setRes, offRes, custRes, coupRes] = await Promise.all([
      fetch("/api/products?all=true", { cache: "no-store" }),
      fetch("/api/admin/orders", { cache: "no-store" }),
      fetch("/api/admin/settings", { cache: "no-store" }),
      fetch("/api/admin/offers", { cache: "no-store" }),
      fetch("/api/customizations", { cache: "no-store" }),
      fetch("/api/admin/coupons", { cache: "no-store" }),
    ]);
    if (coupRes.ok) {
      const cpData = await coupRes.json();
      setCoupons(cpData.coupons || []);
    }
    if (prodRes.ok) {
      const pData = await prodRes.json();
      setProducts(pData.products || []);
    }
    if (ordRes.ok) {
      const oData = await ordRes.json();
      setOrders(oData.orders || []);
    }
    if (offRes.ok) {
      const ofData = await offRes.json();
      setOffers(ofData.offers || []);
      setNowMs(Date.now());
    }
    if (custRes.ok) {
      const cData = await custRes.json();
      setCustomizations(cData.requests || []);
    }
    if (setRes.ok) {
      const sData = await setRes.json();
      if (sData.config) {
        const c = sData.config;
        setSettingsForm({
          storeName: c.storeName,
          brandFont: c.brandFont || activeConfig.brandFont,
          tagline: c.tagline,
          announcementText: c.announcementText,
          heroTitle: c.heroTitle,
          heroHighlight: c.heroHighlight,
          heroSubtitle: c.heroSubtitle,
          heroImageUrl: c.heroImageUrl,
          heroItemCode: c.heroItemCode,
          heroItemLabel: c.heroItemLabel,
          navCategories: (c.navCategories || []).join(", "),
          sampleCodes: (c.sampleCodes || []).join(", "),
          primaryColor: c.primaryColor,
          accentColor: c.accentColor,
          bannerBgColor: c.bannerBgColor,
          freeShippingRupees: String(Math.round(c.freeShippingPaise / 100)),
          standardShippingRupees: String(
            Math.round(c.standardShippingPaise / 100)
          ),
          ownerEmail: c.ownerEmail,
          supportPhone: c.supportPhone || "",
          gstin: c.gstin || "",
          aboutUsText: c.aboutUsText || activeConfig.aboutUsText,
          fabricCareText: c.fabricCareText || activeConfig.fabricCareText,
          termsText: c.termsText || activeConfig.termsText,
          shippingDescription:
            c.shippingDescription || activeConfig.shippingDescription,
          deliveryDescription:
            c.deliveryDescription || activeConfig.deliveryDescription,
          returnsDescription:
            c.returnsDescription || activeConfig.returnsDescription,
          shippingRates: c.shippingRates || DEFAULT_CATEGORY_SHIPPING_RATES,
        });
      }
    }
  }, [
    activeConfig.aboutUsText,
    activeConfig.brandFont,
    activeConfig.deliveryDescription,
    activeConfig.fabricCareText,
    activeConfig.returnsDescription,
    activeConfig.shippingDescription,
    activeConfig.termsText,
  ]);

  async function handleSaveSettings(e: React.FormEvent) {
    e.preventDefault();
    setSettingsMsg(null);
    setSavingSettings(true);
    try {
      const res = await fetch("/api/admin/settings", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...settingsForm,
          freeShippingRupees: Number(settingsForm.freeShippingRupees),
          standardShippingRupees: Number(settingsForm.standardShippingRupees),
          shippingRatesJson: JSON.stringify(settingsForm.shippingRates),
        }),
      });
      const data = await res.json();
      if (res.ok) {
        setSettingsMsg(
          "Store settings saved! Refresh the storefront to see your updated branding."
        );
      } else {
        setSettingsMsg(data.error || "Failed to save settings.");
      }
    } finally {
      setSavingSettings(false);
    }
  }

  useEffect(() => {
    fetch("/api/admin/login")
      .then((r) => r.json())
      .then((d) => {
        setAuthenticated(Boolean(d.authenticated));
        if (d.authenticated) loadDashboardData();
      })
      .catch(() => setAuthenticated(false));
  }, [loadDashboardData]);

  async function handleLogin(e: React.FormEvent) {
    e.preventDefault();
    setAuthError(null);
    const res = await fetch("/api/admin/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ password }),
    });
    if (res.ok) {
      setAuthenticated(true);
      loadDashboardData();
    } else {
      setAuthError("Incorrect admin password.");
    }
  }

  async function handleLogout() {
    await fetch("/api/admin/logout", { method: "POST" });
    setAuthenticated(false);
  }

  async function handleCsvFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    if (/\.(xlsx|xls)$/i.test(file.name)) {
      const XLSX = await import("xlsx");
      const buf = await file.arrayBuffer();
      const wb = XLSX.read(buf, { type: "array" });
      const firstSheet = wb.SheetNames[0];
      if (firstSheet) {
        const csv = XLSX.utils.sheet_to_csv(wb.Sheets[firstSheet]);
        setCsvText(csv);
      }
      return;
    }
    const text = await file.text();
    setCsvText(text);
  }

  async function handleSyncBillbook(e: React.FormEvent) {
    e.preventDefault();
    setSyncing(true);
    setSyncResult(null);
    try {
      const res = await fetch("/api/admin/sync-billbook", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ csvText }),
      });
      const data = await res.json();
      if (res.ok) {
        setSyncResult(data);
        loadDashboardData();
      } else {
        setSyncResult({
          createdCount: 0,
          updatedCount: 0,
          errors: [data.error || "Sync failed"],
        });
      }
    } finally {
      setSyncing(false);
    }
  }

  async function compressImageIfNeeded(file: File): Promise<File> {
    if (!file.type.startsWith("image/") || file.type === "image/svg+xml") {
      return file;
    }
    return new Promise((resolve) => {
      const img = new Image();
      const url = URL.createObjectURL(file);
      img.onload = () => {
        URL.revokeObjectURL(url);
        const maxDim = 900;
        let { width, height } = img;
        if (width > maxDim || height > maxDim) {
          if (width > height) {
            height = Math.round((height * maxDim) / width);
            width = maxDim;
          } else {
            width = Math.round((width * maxDim) / height);
            height = maxDim;
          }
        }
        const canvas = document.createElement("canvas");
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext("2d");
        if (!ctx) {
          resolve(file);
          return;
        }
        ctx.imageSmoothingEnabled = true;
        ctx.imageSmoothingQuality = "high";
        ctx.drawImage(img, 0, 0, width, height);
        canvas.toBlob(
          (blob) => {
            if (blob && blob.size <= 150 * 1024) {
              resolve(new File([blob], "product.webp", { type: "image/webp" }));
            } else {
              canvas.toBlob(
                (smallerWebp) => {
                  if (smallerWebp && smallerWebp.size <= 240 * 1024) {
                    resolve(
                      new File([smallerWebp], "product.webp", {
                        type: "image/webp",
                      })
                    );
                  } else {
                    canvas.toBlob(
                      (jpgBlob) => {
                        if (jpgBlob) {
                          resolve(
                            new File([jpgBlob], "product.jpg", {
                              type: "image/jpeg",
                            })
                          );
                        } else {
                          resolve(blob ? new File([blob], "product.webp", { type: "image/webp" }) : file);
                        }
                      },
                      "image/jpeg",
                      0.72
                    );
                  }
                },
                "image/webp",
                0.68
              );
            }
          },
          "image/webp",
          0.78
        );
      };
      img.onerror = () => {
        URL.revokeObjectURL(url);
        resolve(file);
      };
      img.src = url;
    });
  }

  async function handleImageUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const files = Array.from(e.target.files || []);
    e.target.value = "";
    if (files.length === 0) return;

    const currentTotal =
      (prodForm.imageUrl ? 1 : 0) + prodForm.extraImages.length;
    const remainingSlots = Math.max(0, 4 - currentTotal);
    if (remainingSlots === 0) {
      setProdMessage("Maximum 4 photos allowed per product. Remove one to upload another.");
      return;
    }

    const toUpload = files.slice(0, remainingSlots);
    setUploadingImage(true);
    setProdMessage(`Optimizing & uploading ${toUpload.length} photo(s) for all devices...`);

    try {
      const uploadedUrls: string[] = [];
      let totalOrig = 0;
      let totalComp = 0;
      let lastError = "";

      for (const rawFile of toUpload) {
        const { file, originalBytes, compressedBytes } =
          await compressImageHighQuality(rawFile);
        totalOrig += originalBytes;
        totalComp += compressedBytes;

        const fd = new FormData();
        fd.append("file", file);
        const res = await fetch("/api/admin/upload", {
          method: "POST",
          credentials: "include",
          body: fd,
        });
        const data = await res.json();
        if (res.ok && data.url) {
          uploadedUrls.push(data.url);
        } else {
          lastError = data.error || "Image upload failed.";
        }
      }

      if (uploadedUrls.length > 0) {
        setProdForm((prev) => {
          const merged = [
            ...(prev.imageUrl ? [prev.imageUrl] : []),
            ...prev.extraImages,
            ...uploadedUrls,
          ].slice(0, 4);
          return {
            ...prev,
            imageUrl: merged[0] || "",
            extraImages: merged.slice(1, 4),
          };
        });
        const origKb = Math.round(totalOrig / 1024);
        const compKb = Math.round(totalComp / 1024);
        setProdMessage(
          `Uploaded ${uploadedUrls.length} photo(s) (${origKb} KB -> ${compKb} KB, universal crisp JPEG). Click Save to Live Store.`
        );
      } else if (lastError) {
        setProdMessage(`Photo upload failed: ${lastError}`);
      }
    } catch {
      setProdMessage("Network error during image upload.");
    } finally {
      setUploadingImage(false);
    }
  }

  async function handleOfferImageUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const rawFile = e.target.files?.[0];
    e.target.value = "";
    if (!rawFile) return;

    setUploadingOfferImage(true);
    setOfferMsg("Compressing and uploading offer banner...");
    try {
      const file = await compressImageIfNeeded(rawFile);
      const fd = new FormData();
      fd.append("file", file);
      const res = await fetch("/api/admin/upload", { method: "POST", body: fd });
      const data = await res.json();
      if (res.ok && data.url) {
        setOfferForm((prev) => ({ ...prev, bannerUrl: data.url }));
        setOfferMsg("Offer banner uploaded! Set your time limit and click Publish Offer.");
      } else {
        setOfferMsg(data.error || "Banner upload failed.");
      }
    } catch {
      setOfferMsg("Network error during banner upload.");
    } finally {
      setUploadingOfferImage(false);
    }
  }

  async function handleSaveOffer(e: React.FormEvent) {
    e.preventDefault();
    setOfferMsg(null);
    setSavingOffer(true);
    try {
      const res = await fetch("/api/admin/offers", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: offerForm.title,
          description: offerForm.description,
          bannerUrl: offerForm.bannerUrl,
          delaySecs: Number(offerForm.delaySecs) || 15,
          days: Number(offerForm.days) || 0,
          hours: Number(offerForm.hours) || 0,
          minutes: Number(offerForm.minutes) || 0,
          seconds: Number(offerForm.seconds) || 0,
        }),
      });
      const data = await res.json();
      if (res.ok && data.offer) {
        setOffers((prev) => [data.offer, ...prev]);
        setOfferForm({
          title: "",
          description: "",
          bannerUrl: "",
          delaySecs: "15",
          days: "1",
          hours: "0",
          minutes: "0",
          seconds: "0",
        });
        setOfferMsg("Offer published! Every visitor will see this offer once after spending 10–20 seconds on the site.");
      } else {
        setOfferMsg(data.error || "Failed to publish offer.");
      }
    } finally {
      setSavingOffer(false);
    }
  }

  async function handleToggleOffer(id: string, isActive: boolean) {
    const res = await fetch("/api/admin/offers", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, isActive }),
    });
    if (res.ok) {
      setOffers((prev) =>
        prev.map((o) => (o.id === id ? { ...o, isActive } : o))
      );
    }
  }

  async function handleDeleteOffer(id: string) {
    const res = await fetch(`/api/admin/offers?id=${encodeURIComponent(id)}`, {
      method: "DELETE",
    });
    if (res.ok) {
      setOffers((prev) => prev.filter((o) => o.id !== id));
    }
  }

  async function handlePdfImageSelect(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;

    setPdfExtracting(true);
    setPdfExtractedItems([]);
    setPdfMessage("Reading PDF pages and extracting high-resolution images...");
    try {
      const knownCodes = products.map((p) => p.itemCode);
      const extracted = await extractImagesAndCodesFromPdf(
        file,
        knownCodes,
        (page, total) =>
          setPdfMessage(`Extracting images from page ${page} of ${total}...`)
      );
      setPdfExtractedItems(extracted);
      if (extracted.length === 0) {
        setPdfMessage(
          "No product codes with images were detected in this PDF. Make sure item codes (e.g. ANV-101) appear near each photo."
        );
      } else {
        setPdfMessage(
          `Extracted ${extracted.length} high-res image(s). Verify the codes below and click Upload & Tag All Images.`
        );
      }
    } catch (err) {
      console.error("PDF extract error:", err);
      setPdfMessage("Could not read this PDF file. Please try another PDF.");
    } finally {
      setPdfExtracting(false);
    }
  }

  async function handleUploadExtractedPdfImages() {
    if (pdfExtractedItems.length === 0) return;
    setPdfSaving(true);
    setPdfMessage("Saving and tagging images to product codes...");
    try {
      const res = await fetch("/api/admin/bulk-images", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          items: pdfExtractedItems.map((it) => ({
            itemCode: it.itemCode.trim().toUpperCase(),
            imageUrl: it.imageDataUrl,
          })),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setPdfMessage(data.error || "Failed to save extracted images.");
        return;
      }

      const imageMap = new Map(
        pdfExtractedItems.map((it) => [
          it.itemCode.trim().toUpperCase(),
          it.imageDataUrl,
        ])
      );
      setProducts((prev) =>
        prev.map((p) => {
          const updatedImg = imageMap.get(p.itemCode.toUpperCase());
          return updatedImg ? { ...p, imageUrl: updatedImg } : p;
        })
      );

      const unmatchedNote =
        data.unmatchedCodes?.length > 0
          ? ` Unmatched codes (not in DB yet): ${data.unmatchedCodes.join(", ")}.`
          : "";
      setPdfMessage(
        `Tagged ${data.updatedCount} product(s) with high-resolution images!${unmatchedNote}`
      );
      if (!data.unmatchedCodes?.length) {
        setPdfExtractedItems([]);
      }
    } catch {
      setPdfMessage("Network error while saving extracted images.");
    } finally {
      setPdfSaving(false);
    }
  }

  async function handleSaveProduct(e: React.FormEvent) {
    e.preventDefault();
    setProdMessage(null);
    const overrideObj: Record<string, number> = {};
    if (prodForm.shipHyd.trim() !== "") overrideObj.HYD = Number(prodForm.shipHyd);
    if (prodForm.shipApTs.trim() !== "") overrideObj.AP_TS = Number(prodForm.shipApTs);
    if (prodForm.shipMetro.trim() !== "") overrideObj.METRO = Number(prodForm.shipMetro);
    if (prodForm.shipNonMetro.trim() !== "") overrideObj.NON_METRO = Number(prodForm.shipNonMetro);
    const shippingRatesJson =
      Object.keys(overrideObj).length > 0 ? JSON.stringify(overrideObj) : "";

    const res = await fetch("/api/products", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        itemCode: prodForm.itemCode,
        name: prodForm.name,
        category: prodForm.category,
        subCategory:
          getSubCategoriesForCategory(prodForm.category).length > 0
            ? prodForm.subCategory
            : "",
        blouseType:
          prodForm.category === "Sarees" ? prodForm.blouseType || "NA" : "NA",
        stitchingType:
          prodForm.category === "Sarees"
            ? prodForm.stitchingType || "NA"
            : "NA",
        pieceType:
          prodForm.category === "Dress materials"
            ? prodForm.pieceType || "NA"
            : "NA",
        pantAvailable:
          prodForm.category === "Dress materials" &&
          prodForm.pantAvailable &&
          Number(prodForm.pantPriceRupees) > 0,
        pantPriceRupees:
          prodForm.category === "Dress materials" && prodForm.pantAvailable
            ? Number(prodForm.pantPriceRupees) || 0
            : 0,
        priceRupees: Number(prodForm.priceRupees),
        mrpRupees: Number(prodForm.mrpRupees || prodForm.priceRupees),
        gstRate: Number(prodForm.gstRate),
        stock: Number(prodForm.stock),
        imageUrl: prodForm.imageUrl,
        extraImages: prodForm.extraImages.slice(0, 3),
        shippingRatesJson,
        description: prodForm.description,
        showInCatalog: prodForm.showInCatalog,
        isClearance: prodForm.isClearance,
      }),
    });
    const data = await res.json();
    if (res.ok) {
      setProdMessage(`Saved product ${data.product.itemCode} to database.`);
      setProducts((prev) => {
        const exists = prev.some((p) => p.id === data.product.id);
        return exists
          ? prev.map((p) => (p.id === data.product.id ? data.product : p))
          : [...prev, data.product];
      });
    } else {
      setProdMessage(data.error || "Failed to save product.");
    }
  }

  async function handleOrderStatusChange(
    orderId: string,
    status: string,
    extra?: {
      courierName?: string;
      trackingNumber?: string;
      trackingNote?: string;
    }
  ) {
    const res = await fetch(`/api/admin/orders/${orderId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        status,
        ...(extra?.courierName !== undefined
          ? { courierName: extra.courierName }
          : {}),
        ...(extra?.trackingNumber !== undefined
          ? { trackingNumber: extra.trackingNumber }
          : {}),
        ...(extra?.trackingNote !== undefined
          ? { trackingNote: extra.trackingNote }
          : {}),
      }),
    });
    if (res.ok) {
      const data = await res.json();
      if (data.order) {
        setOrders((prev) =>
          prev.map((o) => (o.id === orderId ? data.order : o))
        );
      } else {
        loadDashboardData();
      }
    }
  }

  async function handleSaveCoupon(e: React.FormEvent) {
    e.preventDefault();
    setCouponMsg(null);
    setSavingCoupon(true);
    try {
      const res = await fetch("/api/admin/coupons", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          code: couponForm.code,
          title: couponForm.title,
          ruleType: couponForm.ruleType,
          minItems:
            couponForm.ruleType === "MIN_ITEMS"
              ? Math.max(2, Number(couponForm.minItems) || 2)
              : 1,
          minOrderRupees: Number(couponForm.minOrderRupees) || 0,
          discountType: couponForm.discountType,
          discountValue: Number(couponForm.discountValue),
          maxDiscountRupees: Number(couponForm.maxDiscountRupees) || 0,
          expiresAt: couponForm.expiresAt,
        }),
      });
      const data = await res.json();
      if (res.ok && data.coupon) {
        setCouponMsg(`Coupon ${data.coupon.code} saved and active!`);
        setCoupons((prev) => {
          const exists = prev.some((c) => c.id === data.coupon.id);
          return exists
            ? prev.map((c) => (c.id === data.coupon.id ? data.coupon : c))
            : [data.coupon, ...prev];
        });
        setCouponForm({
          code: "",
          title: "",
          ruleType: "FIRST_ORDER",
          minItems: "2",
          minOrderRupees: "0",
          discountType: "PERCENT",
          discountValue: "10",
          maxDiscountRupees: "0",
          expiresAt: "",
        });
      } else {
        setCouponMsg(data.error || "Failed to save coupon.");
      }
    } finally {
      setSavingCoupon(false);
    }
  }

  async function handleToggleCoupon(c: AdminCoupon) {
    const res = await fetch("/api/admin/coupons", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: c.id, isActive: !c.isActive }),
    });
    if (res.ok) {
      const data = await res.json();
      setCoupons((prev) =>
        prev.map((item) => (item.id === c.id ? data.coupon : item))
      );
    }
  }

  async function handleDeleteCoupon(id: string) {
    const res = await fetch(`/api/admin/coupons?id=${encodeURIComponent(id)}`, {
      method: "DELETE",
    });
    if (res.ok) {
      setCoupons((prev) => prev.filter((item) => item.id !== id));
    }
  }

  async function handleNewProduct() {
    const nextNum = 101 + products.length;
    setProdForm({
      itemCode: `ANV-${nextNum}`,
      name: "",
      category: activeConfig.navCategories[0] || "Sarees",
      subCategory: "",
      blouseType: "NA",
      stitchingType: "NA",
      pieceType: "NA",
      pantAvailable: false,
      pantPriceRupees: "",
      priceRupees: "",
      mrpRupees: "",
      gstRate: "5",
      stock: "15",
      imageUrl: "",
      extraImages: [],
      shipHyd: "",
      shipApTs: "",
      shipMetro: "",
      shipNonMetro: "",
      description: "",
      showInCatalog: true,
      isClearance: false,
    });
    setProdMessage("Ready to add a new product. Fill in the details and click Save.");
  }

  function handleLoadProductForEdit(p: StoreProduct) {
    const shipOverride = parseProductShippingOverride(p.shippingRatesJson);
    setProdForm({
      itemCode: p.itemCode,
      name: p.name,
      category: p.category,
      subCategory: p.subCategory || "",
      blouseType: p.blouseType || "NA",
      stitchingType: p.stitchingType || "NA",
      pieceType: p.pieceType || "NA",
      pantAvailable: Boolean(p.pantAvailable),
      pantPriceRupees:
        p.pantPricePaise && p.pantPricePaise > 0
          ? String(Math.round(p.pantPricePaise / 100))
          : "",
      priceRupees: String(Math.round(p.pricePaise / 100)),
      mrpRupees: String(Math.round(p.mrpPaise / 100)),
      gstRate: String(p.gstRate),
      stock: String(p.stock),
      imageUrl: p.imageUrl,
      extraImages: parseExtraImages(p.extraImagesJson),
      shipHyd:
        typeof shipOverride?.HYD === "number" ? String(shipOverride.HYD) : "",
      shipApTs:
        typeof shipOverride?.AP_TS === "number"
          ? String(shipOverride.AP_TS)
          : "",
      shipMetro:
        typeof shipOverride?.METRO === "number"
          ? String(shipOverride.METRO)
          : "",
      shipNonMetro:
        typeof shipOverride?.NON_METRO === "number"
          ? String(shipOverride.NON_METRO)
          : "",
      description: p.description,
      showInCatalog: p.showInCatalog ?? true,
      isClearance: Boolean(p.isClearance),
    });
    setProdMessage(`Editing ${p.itemCode} — update fields and click Save.`);
  }

  async function handleToggleCatalog(p: StoreProduct) {
    const nextVal = !(p.showInCatalog ?? true);
    setProducts((prev) =>
      prev.map((item) =>
        item.id === p.id ? { ...item, showInCatalog: nextVal } : item
      )
    );
    const res = await fetch(`/api/products/${p.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ showInCatalog: nextVal }),
    });
    if (!res.ok) {
      setProducts((prev) =>
        prev.map((item) =>
          item.id === p.id ? { ...item, showInCatalog: !nextVal } : item
        )
      );
    }
  }

  async function handleToggleClearance(p: StoreProduct) {
    const nextVal = !Boolean(p.isClearance);
    setProducts((prev) =>
      prev.map((item) =>
        item.id === p.id ? { ...item, isClearance: nextVal } : item
      )
    );
    const res = await fetch(`/api/products/${p.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ isClearance: nextVal }),
    });
    if (!res.ok) {
      setProducts((prev) =>
        prev.map((item) =>
          item.id === p.id ? { ...item, isClearance: !nextVal } : item
        )
      );
      setProdMessage(`Could not update Clearance Sale for ${p.itemCode}.`);
    } else {
      setProdMessage(
        nextVal
          ? `Added ${p.itemCode} to Clearance Sale.`
          : `Removed ${p.itemCode} from Clearance Sale.`
      );
    }
  }

  async function handleDeleteProduct(id: string, itemCode: string) {
    const previous = products;
    setProducts((prev) => prev.filter((p) => p.id !== id));
    setProdMessage(`Removed ${itemCode}.`);

    const res = await fetch(`/api/products/${id}`, { method: "DELETE" });
    if (!res.ok) {
      setProducts(previous);
      setProdMessage(`Could not remove ${itemCode}. Please try again.`);
    }
  }

  if (authenticated === null) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[var(--bg-canvas)] text-sm text-[var(--text-secondary)]">
        Checking admin session...
      </div>
    );
  }

  if (!authenticated) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-[var(--bg-canvas)] px-5">
        <div className="w-full max-w-md rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-8">
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 text-xs text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Back to Anvi Store</span>
          </Link>

          <h1 className="mt-5 font-serif text-2xl font-semibold text-[var(--text-primary)]">
            Label Anvi Atelier Admin
          </h1>
          <p className="mt-1 text-xs text-[var(--text-secondary)]">
            Sign in to sync myBillBook inventory, manage products, and inspect
            order confirmation emails.
          </p>

          {authError && (
            <p className="mt-4 rounded-lg bg-[var(--status-danger)]/10 px-3 py-2 text-xs text-[var(--status-danger)]">
              {authError}
            </p>
          )}

          <form onSubmit={handleLogin} className="mt-5 space-y-4">
            <div>
              <label className="mb-1.5 block text-xs font-medium text-[var(--text-primary)]">
                Admin Password
              </label>
              <input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter admin password"
                className="h-11 w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3.5 text-sm"
              />
            </div>
            <button
              type="submit"
              className="anvi-interactive inline-flex h-11 w-full items-center justify-center gap-2 rounded-full bg-[var(--bg-dark)] text-xs font-medium text-[var(--text-on-dark)] hover:bg-[var(--accent-primary)]"
            >
              <Lock className="h-3.5 w-3.5" />
              <span>Sign In</span>
            </button>
          </form>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[var(--bg-canvas)] text-[var(--text-primary)]">
      <header className="sticky top-0 z-30 border-b-2 border-[var(--accent-gold)] bg-[var(--bg-dark)] text-white">
        <div className="flex h-16 w-full items-center justify-between gap-2 px-3 sm:h-[72px] sm:px-6 lg:px-10">
          <div className="flex min-w-0 items-center gap-2 sm:gap-3">
            <Link
              href="/"
              className="inline-flex min-w-0 items-center gap-2 sm:gap-3"
            >
              <img
                src="/brand/label-anvi-logo-gold.png"
                alt={`${activeConfig.storeName} Logo`}
                className="h-8 w-8 shrink-0 object-contain sm:h-11 sm:w-11"
              />
              <span
                style={{ fontFamily: "var(--font-brand)" }}
                className="truncate whitespace-nowrap text-xs font-bold tracking-[0.12em] text-[var(--accent-gold-bright)] uppercase sm:text-xl sm:tracking-[0.18em]"
              >
                {activeConfig.storeName}
              </span>
            </Link>
            <span className="hidden rounded-full border border-[var(--accent-gold)]/50 bg-white/10 px-2.5 py-0.5 font-mono text-[11px] text-[var(--accent-gold-bright)] sm:inline-flex">
              ADMIN
            </span>
          </div>

          <div className="flex shrink-0 items-center gap-2 sm:gap-3">
            <Link
              href="/"
              className="anvi-interactive inline-flex h-8 items-center whitespace-nowrap rounded-full border border-[var(--accent-gold)]/50 bg-white/10 px-3 text-[11px] font-medium text-white hover:border-[var(--accent-gold-bright)] hover:bg-white/15 sm:h-9 sm:px-4 sm:text-xs"
            >
              Store
            </Link>
            <button
              type="button"
              onClick={handleLogout}
              className="anvi-interactive inline-flex h-8 items-center gap-1.5 whitespace-nowrap rounded-full bg-[var(--accent-gold-bright)] px-3 text-[11px] font-semibold text-[#064424] hover:bg-white sm:h-9 sm:px-4 sm:text-xs"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span>Sign Out</span>
            </button>
          </div>
        </div>
      </header>

      <main className="w-full px-4 py-8 sm:px-6 lg:px-10">
        <div className="grid grid-cols-2 gap-2.5 border-b border-[var(--border-hairline)] pb-4 sm:flex sm:flex-wrap">
          <button
            type="button"
            onClick={() => setTab("sync")}
            className={`anvi-interactive inline-flex h-10 w-full items-center justify-center gap-2 whitespace-nowrap rounded-full px-4 text-xs font-medium sm:w-48 ${
              tab === "sync"
                ? "bg-[var(--bg-dark)] text-[var(--text-on-dark)]"
                : "border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:border-[var(--accent-primary)]"
            }`}
          >
            <FileSpreadsheet className="h-4 w-4 shrink-0" />
            <span>myBillBook Sync</span>
          </button>
          <button
            type="button"
            onClick={() => setTab("products")}
            className={`anvi-interactive inline-flex h-10 w-full items-center justify-center gap-2 whitespace-nowrap rounded-full px-4 text-xs font-medium sm:w-48 ${
              tab === "products"
                ? "bg-[var(--bg-dark)] text-[var(--text-on-dark)]"
                : "border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:border-[var(--accent-primary)]"
            }`}
          >
            <Package className="h-4 w-4 shrink-0" />
            <span>Products ({products.length})</span>
          </button>
          <button
            type="button"
            onClick={() => setTab("offers")}
            className={`anvi-interactive inline-flex h-10 w-full items-center justify-center gap-2 whitespace-nowrap rounded-full px-4 text-xs font-medium sm:w-48 ${
              tab === "offers"
                ? "bg-[var(--bg-dark)] text-[var(--text-on-dark)]"
                : "border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:border-[var(--accent-primary)]"
            }`}
          >
            <Sparkles className="h-4 w-4 shrink-0" />
            <span>Offers ({offers.length})</span>
          </button>
          <button
            type="button"
            onClick={() => setTab("coupons")}
            className={`anvi-interactive inline-flex h-10 w-full items-center justify-center gap-2 whitespace-nowrap rounded-full px-4 text-xs font-medium sm:w-48 ${
              tab === "coupons"
                ? "bg-[var(--bg-dark)] text-[var(--text-on-dark)]"
                : "border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:border-[var(--accent-primary)]"
            }`}
          >
            <Tag className="h-4 w-4 shrink-0" />
            <span>Coupons ({coupons.length})</span>
          </button>
          <button
            type="button"
            onClick={() => setTab("customizations")}
            className={`anvi-interactive inline-flex h-10 w-full items-center justify-center gap-2 whitespace-nowrap rounded-full px-4 text-xs font-medium sm:w-48 ${
              tab === "customizations"
                ? "bg-[var(--bg-dark)] text-[var(--text-on-dark)]"
                : "border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:border-[var(--accent-primary)]"
            }`}
          >
            <Scissors className="h-4 w-4 shrink-0" />
            <span>Customizations ({customizations.length})</span>
          </button>
          <button
            type="button"
            onClick={() => setTab("orders")}
            className={`anvi-interactive inline-flex h-10 w-full items-center justify-center gap-2 whitespace-nowrap rounded-full px-4 text-xs font-medium sm:w-48 ${
              tab === "orders"
                ? "bg-[var(--bg-dark)] text-[var(--text-on-dark)]"
                : "border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:border-[var(--accent-primary)]"
            }`}
          >
            <ShoppingCart className="h-4 w-4 shrink-0" />
            <span>Orders ({orders.length})</span>
          </button>
          <button
            type="button"
            onClick={() => setTab("settings")}
            className={`anvi-interactive inline-flex h-10 w-full items-center justify-center gap-2 whitespace-nowrap rounded-full px-4 text-xs font-medium sm:w-48 ${
              tab === "settings"
                ? "bg-[var(--bg-dark)] text-[var(--text-on-dark)]"
                : "border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:border-[var(--accent-primary)]"
            }`}
          >
            <Settings className="h-4 w-4 shrink-0" />
            <span>Store Settings</span>
          </button>
        </div>

        {/* TAB 1: myBillBook Sync */}
        {tab === "sync" && (
          <section className="mt-6 grid grid-cols-1 gap-8 lg:grid-cols-12">
            <div className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6 lg:col-span-7">
              <h2 className="font-serif text-2xl font-semibold">
                Sync from myBillBook Excel / CSV
              </h2>
              <p className="mt-1 text-xs leading-relaxed text-[var(--text-secondary)]">
                Export your Items list from myBillBook as Excel (.xlsx) or CSV
                and upload it here. Products are matched by their unique{" "}
                <code className="font-mono text-[var(--text-primary)]">
                  Item Code
                </code>{" "}
                so prices and stock update without losing linked photos.
              </p>

              <form onSubmit={handleSyncBillbook} className="mt-5 space-y-4">
                <div className="flex flex-wrap items-center gap-3">
                  <label className="anvi-interactive inline-flex cursor-pointer items-center gap-2 rounded-full border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-4 py-2 text-xs font-medium hover:bg-[var(--bg-subtle)]">
                    <Upload className="h-3.5 w-3.5" />
                    <span>Choose Excel / CSV File</span>
                    <input
                      type="file"
                      accept=".csv,.xlsx,.xls,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
                      onChange={handleCsvFile}
                      className="hidden"
                    />
                  </label>
                  <a
                    href="/mybillbook-sample.xlsx"
                    download="mybillbook-sample.xlsx"
                    className="anvi-interactive inline-flex items-center gap-1.5 rounded-full border border-[var(--accent-primary)] px-4 py-2 text-xs font-medium text-[var(--accent-primary)] hover:bg-[var(--accent-primary)] hover:text-white"
                  >
                    <Download className="h-3.5 w-3.5" />
                    <span>Download Sample Excel (.xlsx)</span>
                  </a>
                  <button
                    type="button"
                    onClick={() => setCsvText(SAMPLE_BILLBOOK_CSV)}
                    className="text-xs font-medium text-[var(--accent-primary)] underline underline-offset-4"
                  >
                    Load Sample CSV Text
                  </button>
                </div>

                <textarea
                  rows={8}
                  value={csvText}
                  onChange={(e) => setCsvText(e.target.value)}
                  placeholder="Paste myBillBook CSV rows here..."
                  className="w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg-canvas)] p-3.5 font-mono text-xs"
                />

                <button
                  type="submit"
                  disabled={syncing || !csvText.trim()}
                  className="anvi-interactive rounded-full bg-[var(--accent-primary)] px-6 py-3 text-xs font-medium text-white hover:bg-[var(--accent-primary-hover)] disabled:opacity-50"
                >
                  {syncing ? "Syncing..." : "Sync Products to Live Store"}
                </button>
              </form>

              {syncResult && (
                <div className="mt-5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] p-4 text-xs">
                  <p className="font-semibold text-[var(--status-success)]">
                    Sync Complete: {syncResult.createdCount} created,{" "}
                    {syncResult.updatedCount} updated.
                  </p>
                  {syncResult.errors.length > 0 && (
                    <ul className="mt-2 list-disc pl-4 text-[var(--status-danger)]">
                      {syncResult.errors.map((err, idx) => (
                        <li key={idx}>{err}</li>
                      ))}
                    </ul>
                  )}
                </div>
              )}
            </div>

            <div className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6 lg:col-span-5">
              <h3 className="text-sm font-semibold">Supported CSV Columns</h3>
              <ul className="mt-3 space-y-2 text-xs text-[var(--text-secondary)]">
                <li>
                  <span className="font-mono font-medium text-[var(--text-primary)]">
                    Item Code
                  </span>{" "}
                  (Required — unique lookup code, e.g. ANV-201)
                </li>
                <li>
                  <span className="font-mono font-medium text-[var(--text-primary)]">
                    Item Name
                  </span>{" "}
                  (Required)
                </li>
                <li>
                  <span className="font-mono font-medium text-[var(--text-primary)]">
                    Sale Price
                  </span>{" "}
                  (Required — in ₹)
                </li>
                <li>
                  <span className="font-mono font-medium text-[var(--text-primary)]">
                    MRP, Current Stock, GST, Category, Description
                  </span>{" "}
                  (Optional)
                </li>
              </ul>
            </div>
          </section>
        )}

        {/* TAB 2: Products */}
        {tab === "products" && (
          <section className="mt-6 grid grid-cols-1 gap-8 lg:grid-cols-12">
            <form
              onSubmit={handleSaveProduct}
              className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6 lg:col-span-5"
            >
              <div className="flex items-center justify-between gap-2">
                <h2 className="flex items-center gap-2 text-base font-semibold">
                  <Plus className="h-4 w-4 text-[var(--accent-primary)]" />
                  <span>Add or Update Product</span>
                </h2>
                <button
                  type="button"
                  onClick={handleNewProduct}
                  className="anvi-interactive rounded-full border border-[var(--accent-primary)] px-3 py-1 text-[11px] font-medium text-[var(--accent-primary)] hover:bg-[var(--accent-primary)] hover:text-white"
                >
                  + Add New
                </button>
              </div>

              {prodMessage && (
                <p className="mt-3 rounded-lg bg-[var(--bg-subtle)] px-3 py-2 text-xs font-medium text-[var(--text-primary)]">
                  {prodMessage}
                </p>
              )}

              <div className="mt-4 grid grid-cols-2 gap-3 text-xs">
                <div>
                  <label className="mb-1 block font-medium">Item Code</label>
                  <input
                    required
                    value={prodForm.itemCode}
                    onChange={(e) =>
                      setProdForm({ ...prodForm, itemCode: e.target.value })
                    }
                    placeholder="ANV-301"
                    className="h-10 w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3 font-mono"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-medium">Category</label>
                  <select
                    required
                    value={prodForm.category}
                    onChange={(e) =>
                      setProdForm({
                        ...prodForm,
                        category: e.target.value,
                        subCategory: "",
                        blouseType: "NA",
                        stitchingType: "NA",
                        pieceType: "NA",
                        pantAvailable: false,
                        pantPriceRupees: "",
                      })
                    }
                    className="h-10 w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3"
                  >
                    {Array.from(
                      new Set([
                        ...activeConfig.navCategories,
                        "New Arrivals",
                        "Jewellery",
                        prodForm.category,
                      ])
                    )
                      .filter(Boolean)
                      .map((cat) => (
                        <option key={cat} value={cat}>
                          {cat}
                        </option>
                      ))}
                  </select>
                </div>
                {getSubCategoriesForCategory(prodForm.category).length > 0 && (
                  <div className="col-span-2">
                    <label className="mb-1 block font-medium">
                      {prodForm.category} Sub-Section
                    </label>
                    <select
                      value={prodForm.subCategory}
                      onChange={(e) =>
                        setProdForm({
                          ...prodForm,
                          subCategory: e.target.value,
                        })
                      }
                      className="h-10 w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3"
                    >
                      <option value="">
                        Auto-detect from Product Name / Description
                      </option>
                      {getSubCategoriesForCategory(prodForm.category).map(
                        (sub) => (
                          <option key={sub} value={sub}>
                            {sub}
                          </option>
                        )
                      )}
                    </select>
                  </div>
                )}
                {prodForm.category === "Sarees" && (
                  <>
                    <div>
                      <label className="mb-1 block font-medium">
                        Blouse Option
                      </label>
                      <select
                        value={prodForm.blouseType}
                        onChange={(e) =>
                          setProdForm({
                            ...prodForm,
                            blouseType: e.target.value,
                          })
                        }
                        className="h-10 w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3"
                      >
                        <option value="NA">NA (Not Specified)</option>
                        <option value="With Blouse">With Blouse</option>
                        <option value="Without Blouse">Without Blouse</option>
                      </select>
                    </div>
                    <div>
                      <label className="mb-1 block font-medium">
                        Stitching Option
                      </label>
                      <select
                        value={prodForm.stitchingType}
                        onChange={(e) =>
                          setProdForm({
                            ...prodForm,
                            stitchingType: e.target.value,
                          })
                        }
                        className="h-10 w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3"
                      >
                        <option value="NA">NA (Not Specified)</option>
                        <option value="Stitched">Stitched</option>
                        <option value="Unstitched">Unstitched</option>
                      </select>
                    </div>
                  </>
                )}
                {prodForm.category === "Dress materials" && (
                  <>
                    <div>
                      <label className="mb-1 block font-medium">
                        Set Option
                      </label>
                      <select
                        value={prodForm.pieceType}
                        onChange={(e) =>
                          setProdForm({
                            ...prodForm,
                            pieceType: e.target.value,
                          })
                        }
                        className="h-10 w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3"
                      >
                        <option value="NA">NA (Not Specified)</option>
                        <option value="2 Piece">2 Piece</option>
                        <option value="3 Piece">3 Piece</option>
                      </select>
                    </div>
                    <div>
                      <label className="mb-1 block font-medium">
                        Pant Add-on Price (₹)
                      </label>
                      <div className="flex h-10 items-center gap-2">
                        <input
                          type="checkbox"
                          checked={prodForm.pantAvailable}
                          onChange={(e) =>
                            setProdForm({
                              ...prodForm,
                              pantAvailable: e.target.checked,
                            })
                          }
                          aria-label="Enable pant add-on"
                          className="h-4 w-4 accent-[var(--accent-primary)]"
                        />
                        <input
                          type="number"
                          min={0}
                          disabled={!prodForm.pantAvailable}
                          value={prodForm.pantPriceRupees}
                          onChange={(e) =>
                            setProdForm({
                              ...prodForm,
                              pantPriceRupees: e.target.value,
                            })
                          }
                          placeholder={
                            prodForm.pantAvailable ? "e.g. 499" : "NA"
                          }
                          className="h-10 w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3 disabled:opacity-50"
                        />
                      </div>
                    </div>
                  </>
                )}
                <div className="col-span-2">
                  <label className="mb-1 block font-medium">Product Name</label>
                  <input
                    required
                    value={prodForm.name}
                    onChange={(e) =>
                      setProdForm({ ...prodForm, name: e.target.value })
                    }
                    placeholder="Handcrafted Brass Tray"
                    className="h-10 w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-medium">Sale Price (₹)</label>
                  <input
                    required
                    type="number"
                    value={prodForm.priceRupees}
                    onChange={(e) =>
                      setProdForm({ ...prodForm, priceRupees: e.target.value })
                    }
                    className="h-10 w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-medium">MRP (₹)</label>
                  <input
                    type="number"
                    value={prodForm.mrpRupees}
                    onChange={(e) =>
                      setProdForm({ ...prodForm, mrpRupees: e.target.value })
                    }
                    className="h-10 w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-medium">Stock</label>
                  <input
                    required
                    type="number"
                    value={prodForm.stock}
                    onChange={(e) =>
                      setProdForm({ ...prodForm, stock: e.target.value })
                    }
                    className="h-10 w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-medium">GST (%)</label>
                  <input
                    required
                    type="number"
                    value={prodForm.gstRate}
                    onChange={(e) =>
                      setProdForm({ ...prodForm, gstRate: e.target.value })
                    }
                    className="h-10 w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3"
                  />
                </div>
                <div className="col-span-2">
                  <label className="mb-1 block font-medium">
                    Product Photos (Up to 4 Photos · Auto-Compressed Crisp WebP)
                  </label>
                  <div className="flex gap-2">
                    <input
                      value={prodForm.imageUrl}
                      onChange={(e) =>
                        setProdForm({ ...prodForm, imageUrl: e.target.value })
                      }
                      placeholder="Primary cover image URL — or click Upload (select up to 4)"
                      className="h-10 flex-1 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3 font-mono"
                    />
                    <label className="anvi-interactive inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-[var(--accent-primary)] px-3 text-xs font-medium text-[var(--accent-primary)] hover:bg-[var(--accent-primary)] hover:text-white">
                      <Upload className="h-4 w-4" />
                      <span>{uploadingImage ? "..." : "Upload (Max 4)"}</span>
                      <input
                        type="file"
                        accept="image/*,.heic,.heif,.jpg,.jpeg,.png,.webp"
                        multiple
                        onChange={handleImageUpload}
                        className="hidden"
                      />
                    </label>
                  </div>
                  {(prodForm.imageUrl || prodForm.extraImages.length > 0) && (
                    <div className="mt-2.5 grid grid-cols-4 gap-2">
                      {[
                        ...(prodForm.imageUrl ? [prodForm.imageUrl] : []),
                        ...prodForm.extraImages,
                      ]
                        .slice(0, 4)
                        .map((imgUrl, idx) => (
                          <div
                            key={`${imgUrl}-${idx}`}
                            className="relative overflow-hidden rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-subtle)] p-1"
                          >
                            <img
                              src={imgUrl}
                              alt={`Product ${idx + 1}`}
                              className="aspect-[3/4] w-full rounded object-cover object-top"
                            />
                            <span className="mt-1 block text-center font-mono text-[9px] text-[var(--text-secondary)]">
                              {idx === 0 ? "Cover" : `Photo ${idx + 1}`}
                            </span>
                            <button
                              type="button"
                              onClick={() => {
                                setProdForm((prev) => {
                                  const all = [
                                    ...(prev.imageUrl ? [prev.imageUrl] : []),
                                    ...prev.extraImages,
                                  ];
                                  all.splice(idx, 1);
                                  return {
                                    ...prev,
                                    imageUrl: all[0] || "",
                                    extraImages: all.slice(1, 4),
                                  };
                                });
                              }}
                              className="mt-0.5 block w-full text-center text-[10px] font-medium text-[var(--status-danger)] underline"
                            >
                              Remove
                            </button>
                          </div>
                        ))}
                    </div>
                  )}
                </div>
                <div className="col-span-2">
                  <label className="mb-1 block font-medium">Description</label>
                  <textarea
                    required
                    rows={3}
                    value={prodForm.description}
                    onChange={(e) =>
                      setProdForm({ ...prodForm, description: e.target.value })
                    }
                    className="w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] p-3"
                  />
                </div>
                <div className="col-span-2 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] p-3">
                  <p className="font-medium text-[var(--text-primary)]">
                    Custom Product Shipping Charges (₹) — Optional
                  </p>
                  <p className="mt-0.5 text-[11px] text-[var(--text-secondary)]">
                    Leave blank to automatically use the Category&apos;s shipping charges.
                  </p>
                  <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-4">
                    <input
                      type="number"
                      min="0"
                      placeholder="Hyd ₹"
                      value={prodForm.shipHyd}
                      onChange={(e) =>
                        setProdForm({ ...prodForm, shipHyd: e.target.value })
                      }
                      className="h-9 rounded-lg border border-[var(--border-strong)] bg-white px-2.5 text-xs"
                    />
                    <input
                      type="number"
                      min="0"
                      placeholder="AP/TS ₹"
                      value={prodForm.shipApTs}
                      onChange={(e) =>
                        setProdForm({ ...prodForm, shipApTs: e.target.value })
                      }
                      className="h-9 rounded-lg border border-[var(--border-strong)] bg-white px-2.5 text-xs"
                    />
                    <input
                      type="number"
                      min="0"
                      placeholder="Metros ₹"
                      value={prodForm.shipMetro}
                      onChange={(e) =>
                        setProdForm({ ...prodForm, shipMetro: e.target.value })
                      }
                      className="h-9 rounded-lg border border-[var(--border-strong)] bg-white px-2.5 text-xs"
                    />
                    <input
                      type="number"
                      min="0"
                      placeholder="Non-Metros ₹"
                      value={prodForm.shipNonMetro}
                      onChange={(e) =>
                        setProdForm({
                          ...prodForm,
                          shipNonMetro: e.target.value,
                        })
                      }
                      className="h-9 rounded-lg border border-[var(--border-strong)] bg-white px-2.5 text-xs"
                    />
                  </div>
                </div>
                <div className="col-span-2 space-y-2">
                  <label className="flex cursor-pointer items-center gap-2 text-xs font-medium">
                    <input
                      type="checkbox"
                      checked={prodForm.showInCatalog}
                      onChange={(e) =>
                        setProdForm({
                          ...prodForm,
                          showInCatalog: e.target.checked,
                        })
                      }
                      className="h-4 w-4 accent-[var(--accent-primary)]"
                    />
                    <span>Show on main website (Featured / Top Rated)</span>
                  </label>
                  <label className="flex cursor-pointer items-center gap-2 text-xs font-medium text-[var(--accent-primary)]">
                    <input
                      type="checkbox"
                      checked={prodForm.isClearance}
                      onChange={(e) =>
                        setProdForm({
                          ...prodForm,
                          isClearance: e.target.checked,
                        })
                      }
                      className="h-4 w-4 accent-[var(--accent-primary)]"
                    />
                    <span>Add to Clearance Sale</span>
                  </label>
                </div>
              </div>

              <button
                type="submit"
                disabled={uploadingImage}
                className="anvi-interactive mt-5 h-11 w-full rounded-full bg-[var(--bg-dark)] text-xs font-medium text-[var(--text-on-dark)] hover:bg-[var(--accent-primary)] disabled:opacity-50"
              >
                {uploadingImage ? "Uploading Photo..." : "Save to Live Store"}
              </button>
            </form>

            <div className="overflow-x-auto rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6 lg:col-span-7">
              <div className="flex items-center justify-between gap-3">
                <h2 className="text-base font-semibold">Live Catalog</h2>
                <button
                  type="button"
                  onClick={handleNewProduct}
                  className="anvi-interactive inline-flex items-center gap-1.5 rounded-full bg-[var(--accent-primary)] px-4 py-1.5 text-xs font-medium text-white hover:bg-[var(--accent-primary-hover)]"
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>Add New Product</span>
                </button>
              </div>
              <table className="mt-4 w-full text-left text-xs">
                <thead className="border-b border-[var(--border-hairline)] text-[var(--text-secondary)]">
                  <tr>
                    <th className="py-2 pr-3">Code</th>
                    <th className="py-2 pr-3">Item</th>
                    <th className="py-2 pr-3">Price</th>
                    <th className="py-2 pr-3">Stock</th>
                    <th className="py-2 pr-3">Visibility</th>
                    <th className="py-2 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border-hairline)]">
                  {products.map((p) => (
                    <tr key={p.id}>
                      <td className="py-3 pr-3 font-mono font-medium text-[var(--accent-primary)]">
                        {p.itemCode}
                      </td>
                      <td className="py-3 pr-3 font-medium">{p.name}</td>
                      <td className="py-3 pr-3">{formatINR(p.pricePaise)}</td>
                      <td className="py-3 pr-3 font-mono">{p.stock}</td>
                      <td className="py-3 pr-3">
                        <div className="flex flex-wrap gap-1.5">
                          <button
                            type="button"
                            onClick={() => handleToggleCatalog(p)}
                            className={`rounded-full px-2.5 py-0.5 text-[10px] font-semibold ${
                              p.showInCatalog !== false
                                ? "bg-[var(--accent-primary)] text-white"
                                : "border border-[var(--border-strong)] bg-[var(--bg-subtle)] text-[var(--text-secondary)]"
                            }`}
                          >
                            {p.showInCatalog !== false ? "On Site" : "DB Only"}
                          </button>
                          <button
                            type="button"
                            onClick={() => handleToggleClearance(p)}
                            className={`rounded-full px-2.5 py-0.5 text-[10px] font-semibold ${
                              p.isClearance
                                ? "bg-[var(--accent-gold)] text-[var(--bg-dark)]"
                                : "border border-[var(--border-strong)] bg-[var(--bg-subtle)] text-[var(--text-secondary)] hover:border-[var(--accent-gold)]"
                            }`}
                          >
                            {p.isClearance ? "Clearance" : "+ Clearance"}
                          </button>
                        </div>
                      </td>
                      <td className="py-3 text-right">
                        <div className="inline-flex gap-2">
                          <button
                            type="button"
                            onClick={() => handleLoadProductForEdit(p)}
                            className="rounded border border-[var(--border-strong)] px-2 py-0.5 text-[11px] font-medium hover:border-[var(--accent-primary)]"
                          >
                            Edit
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteProduct(p.id, p.itemCode)}
                            className="rounded border border-[var(--border-hairline)] px-2 py-0.5 text-[11px] text-[var(--status-danger)] hover:border-[var(--status-danger)]"
                          >
                            Remove
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Bulk Upload Product Images from PDF */}
            <div className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6 lg:col-span-12">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                  <h2 className="font-serif text-2xl font-semibold">
                    Upload Product Images (from PDF)
                  </h2>
                  <p className="mt-1 text-xs text-[var(--text-secondary)]">
                    Already added products without photos? Upload a catalog PDF
                    containing product images alongside their Item Codes (e.g.
                    ANV-101) — each photo is extracted at full resolution
                    without cropping and auto-tagged to its matching code.
                  </p>
                </div>
                <label className="anvi-interactive inline-flex cursor-pointer items-center gap-2 rounded-full bg-[var(--bg-dark)] px-5 py-2.5 text-xs font-semibold text-white hover:bg-[var(--accent-primary)]">
                  <Upload className="h-4 w-4" />
                  <span>
                    {pdfExtracting ? "Extracting..." : "Select Catalog PDF"}
                  </span>
                  <input
                    type="file"
                    accept="application/pdf,.pdf"
                    disabled={pdfExtracting || pdfSaving}
                    onChange={handlePdfImageSelect}
                    className="hidden"
                  />
                </label>
              </div>

              {pdfMessage && (
                <p className="mt-4 rounded-xl bg-[var(--bg-subtle)] px-4 py-2.5 text-xs font-medium text-[var(--text-primary)]">
                  {pdfMessage}
                </p>
              )}

              {pdfExtractedItems.length > 0 && (
                <div className="mt-5 space-y-4">
                  <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
                    {pdfExtractedItems.map((item, idx) => (
                      <div
                        key={`${item.pageNumber}-${idx}`}
                        className="overflow-hidden rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-2.5 text-xs"
                      >
                        <img
                          src={item.imageDataUrl}
                          alt={item.itemCode}
                          className="aspect-[3/4] w-full rounded-lg bg-[var(--bg-subtle)] object-cover object-top"
                        />
                        <div className="mt-2">
                          <label className="mb-1 block text-[10px] text-[var(--text-secondary)]">
                            Page {item.pageNumber} &middot;{" "}
                            {products.some(
                              (p) =>
                                p.itemCode.toUpperCase() ===
                                item.itemCode.trim().toUpperCase()
                            )
                              ? "Matched in DB"
                              : "Code not in DB"}
                          </label>
                          <input
                            value={item.itemCode}
                            onChange={(e) => {
                              const val = e.target.value.toUpperCase();
                              setPdfExtractedItems((prev) =>
                                prev.map((entry, i) =>
                                  i === idx ? { ...entry, itemCode: val } : entry
                                )
                              );
                            }}
                            className="h-8 w-full rounded border border-[var(--border-strong)] bg-white px-2 font-mono text-xs font-semibold"
                          />
                        </div>
                      </div>
                    ))}
                  </div>

                  <div className="flex flex-wrap items-center justify-end gap-3">
                    <button
                      type="button"
                      onClick={() => {
                        setPdfExtractedItems([]);
                        setPdfMessage(null);
                      }}
                      className="rounded-full border border-[var(--border-strong)] px-4 py-2 text-xs font-medium"
                    >
                      Clear
                    </button>
                    <button
                      type="button"
                      disabled={pdfSaving}
                      onClick={handleUploadExtractedPdfImages}
                      className="anvi-interactive inline-flex h-10 items-center gap-2 rounded-full bg-[var(--accent-primary)] px-6 text-xs font-semibold tracking-wider text-white uppercase hover:bg-[var(--accent-primary-hover)] disabled:opacity-50"
                    >
                      <Upload className="h-3.5 w-3.5" />
                      <span>
                        {pdfSaving
                          ? "Tagging Images..."
                          : `Upload & Tag ${pdfExtractedItems.length} Image(s)`}
                      </span>
                    </button>
                  </div>
                </div>
              )}
            </div>
          </section>
        )}

        {/* TAB: Coupons & Discounts */}
        {tab === "coupons" && (
          <section className="mt-6 grid grid-cols-1 gap-8 lg:grid-cols-12">
            <div className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6 lg:col-span-5">
              <h2 className="font-serif text-2xl font-semibold">
                Create Coupon &amp; Discount Rule
              </h2>
              <p className="mt-1 text-xs text-[var(--text-secondary)]">
                Configure unique coupon codes for 1st Order, 2nd Order, Multi-Item
                (1+1), or All Orders. Server calculates exact discounts at checkout.
              </p>

              <form onSubmit={handleSaveCoupon} className="mt-5 space-y-3 text-xs">
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="mb-1 block font-medium">
                      Unique Coupon Code
                    </label>
                    <input
                      required
                      value={couponForm.code}
                      onChange={(e) =>
                        setCouponForm({
                          ...couponForm,
                          code: e.target.value.toUpperCase().replace(/[^A-Z0-9_-]/g, ""),
                        })
                      }
                      placeholder="FIRST10"
                      className="h-10 w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3 font-mono uppercase"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block font-medium">
                      Eligibility Rule
                    </label>
                    <select
                      value={couponForm.ruleType}
                      onChange={(e) =>
                        setCouponForm({
                          ...couponForm,
                          ruleType: e.target.value,
                        })
                      }
                      className="h-10 w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3"
                    >
                      <option value="FIRST_ORDER">1st Order Only</option>
                      <option value="SECOND_ORDER">2nd Order Only</option>
                      <option value="MIN_ITEMS">Multi-Item / 1+1 (Min Qty)</option>
                      <option value="ALL">All Orders</option>
                    </select>
                  </div>
                </div>

                <div>
                  <label className="mb-1 block font-medium">
                    Offer Title / Label
                  </label>
                  <input
                    required
                    value={couponForm.title}
                    onChange={(e) =>
                      setCouponForm({ ...couponForm, title: e.target.value })
                    }
                    placeholder="Welcome 10% Off Your 1st Order"
                    className="h-10 w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="mb-1 block font-medium">
                      Discount Type
                    </label>
                    <select
                      value={couponForm.discountType}
                      onChange={(e) =>
                        setCouponForm({
                          ...couponForm,
                          discountType: e.target.value,
                        })
                      }
                      className="h-10 w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3"
                    >
                      <option value="PERCENT">Percentage (%)</option>
                      <option value="FLAT">Flat Amount (₹)</option>
                    </select>
                  </div>
                  <div>
                    <label className="mb-1 block font-medium">
                      {couponForm.discountType === "PERCENT"
                        ? "Discount (%)"
                        : "Discount (₹)"}
                    </label>
                    <input
                      required
                      type="number"
                      min="1"
                      max={couponForm.discountType === "PERCENT" ? "90" : "500000"}
                      value={couponForm.discountValue}
                      onChange={(e) =>
                        setCouponForm({
                          ...couponForm,
                          discountValue: e.target.value,
                        })
                      }
                      className="h-10 w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  {couponForm.ruleType === "MIN_ITEMS" && (
                    <div>
                      <label className="mb-1 block font-medium">
                        Min Items (e.g. 2 for 1+1)
                      </label>
                      <input
                        type="number"
                        min="2"
                        max="50"
                        value={couponForm.minItems}
                        onChange={(e) =>
                          setCouponForm({
                            ...couponForm,
                            minItems: e.target.value,
                          })
                        }
                        className="h-10 w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3"
                      />
                    </div>
                  )}
                  <div>
                    <label className="mb-1 block font-medium">
                      Min Order Value (₹)
                    </label>
                    <input
                      type="number"
                      min="0"
                      value={couponForm.minOrderRupees}
                      onChange={(e) =>
                        setCouponForm({
                          ...couponForm,
                          minOrderRupees: e.target.value,
                        })
                      }
                      className="h-10 w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block font-medium">
                      Max Discount Cap (₹, 0 = none)
                    </label>
                    <input
                      type="number"
                      min="0"
                      value={couponForm.maxDiscountRupees}
                      onChange={(e) =>
                        setCouponForm({
                          ...couponForm,
                          maxDiscountRupees: e.target.value,
                        })
                      }
                      className="h-10 w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3"
                    />
                  </div>
                </div>

                <div>
                  <label className="mb-1 block font-medium">
                    Optional Expiry Date
                  </label>
                  <input
                    type="date"
                    value={couponForm.expiresAt}
                    onChange={(e) =>
                      setCouponForm({
                        ...couponForm,
                        expiresAt: e.target.value,
                      })
                    }
                    className="h-10 w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3"
                  />
                </div>

                {couponMsg && (
                  <p className="rounded-lg bg-[var(--bg-subtle)] px-3 py-2 text-xs font-medium text-[var(--accent-primary)]">
                    {couponMsg}
                  </p>
                )}

                <button
                  type="submit"
                  disabled={savingCoupon}
                  className="anvi-interactive h-11 w-full rounded-full bg-[var(--bg-dark)] text-xs font-semibold text-white hover:bg-[var(--accent-primary)] disabled:opacity-50"
                >
                  {savingCoupon ? "Saving Coupon..." : "Save & Activate Coupon"}
                </button>
              </form>
            </div>

            <div className="space-y-3 lg:col-span-7">
              <h2 className="font-serif text-2xl font-semibold">
                Active &amp; Saved Coupons ({coupons.length})
              </h2>
              {coupons.length === 0 ? (
                <div className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-8 text-center text-xs text-[var(--text-secondary)]">
                  No coupons yet. Create your first 1st-order, 2nd-order, or 1+1
                  multi-item coupon on the left.
                </div>
              ) : (
                coupons.map((c) => (
                  <div
                    key={c.id}
                    className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-4 text-xs"
                  >
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="rounded bg-[var(--bg-subtle)] px-2.5 py-1 font-mono text-xs font-bold text-[var(--accent-primary)]">
                          {c.code}
                        </span>
                        <span className="font-semibold text-[var(--text-primary)]">
                          {c.discountType === "PERCENT"
                            ? `${c.discountValue}% OFF`
                            : `${formatINR(c.discountValue)} OFF`}
                        </span>
                        <span className="rounded-full border border-[var(--border-hairline)] px-2 py-0.5 text-[10px] font-medium text-[var(--text-secondary)]">
                          {c.ruleType === "FIRST_ORDER"
                            ? "1st Order"
                            : c.ruleType === "SECOND_ORDER"
                              ? "2nd Order"
                              : c.ruleType === "MIN_ITEMS"
                                ? `Min ${c.minItems} Items (1+1)`
                                : "All Orders"}
                        </span>
                      </div>
                      <p className="mt-1 text-[var(--text-secondary)]">
                        {c.title}
                        {c.minOrderPaise > 0
                          ? ` · Min ${formatINR(c.minOrderPaise)}`
                          : ""}
                        {c.maxDiscountPaise > 0
                          ? ` · Cap ${formatINR(c.maxDiscountPaise)}`
                          : ""}
                        {c.expiresAt && (
                          <span
                            className={
                              new Date(c.expiresAt).getTime() < nowMs
                                ? " font-semibold text-[var(--status-danger)]"
                                : ""
                            }
                          >
                            {" · "}
                            {new Date(c.expiresAt).getTime() < nowMs
                              ? "Expired"
                              : `Expires ${new Date(c.expiresAt).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })}`}
                          </span>
                        )}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => handleToggleCoupon(c)}
                        className={`rounded-full px-3 py-1 text-[11px] font-semibold ${
                          c.isActive
                            ? "bg-[var(--status-success)]/15 text-[var(--status-success)]"
                            : "bg-[var(--bg-subtle)] text-[var(--text-secondary)]"
                        }`}
                      >
                        {c.isActive ? "Active" : "Paused"}
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteCoupon(c.id)}
                        className="rounded-full p-1.5 text-[var(--text-secondary)] hover:text-[var(--status-danger)]"
                        title="Delete coupon"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </section>
        )}

        {/* TAB: Offers & Popup Banners */}
        {tab === "offers" && (
          <section className="mt-6 grid grid-cols-1 gap-8 lg:grid-cols-12">
            <div className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6 lg:col-span-5">
              <h2 className="font-serif text-2xl font-semibold">
                Create Offer Banner
              </h2>
              <p className="mt-1 text-xs text-[var(--text-secondary)]">
                Upload an offer banner with a custom time limit (days, hours,
                minutes, seconds). Every customer sees it once in the center of
                the screen after spending 10–20 seconds on the site. Publishing
                a new offer shows it once again to visitors.
              </p>

              {offerMsg && (
                <p className="mt-4 rounded-lg bg-[var(--bg-subtle)] px-3 py-2 text-xs text-[var(--text-primary)]">
                  {offerMsg}
                </p>
              )}

              <form onSubmit={handleSaveOffer} className="mt-5 space-y-4 text-xs">
                <div>
                  <label className="mb-1 block font-medium">
                    Offer Title *
                  </label>
                  <input
                    required
                    value={offerForm.title}
                    onChange={(e) =>
                      setOfferForm({ ...offerForm, title: e.target.value })
                    }
                    placeholder="e.g. Festive Silk Edit — Flat 20% Off"
                    className="h-10 w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3"
                  />
                </div>

                <div>
                  <label className="mb-1 block font-medium">
                    Offer Details / Code (Optional)
                  </label>
                  <textarea
                    rows={2}
                    value={offerForm.description}
                    onChange={(e) =>
                      setOfferForm({
                        ...offerForm,
                        description: e.target.value,
                      })
                    }
                    placeholder="e.g. Use code ANVI20 or enjoy complimentary gift wrapping today."
                    className="w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] p-3"
                  />
                </div>

                <div>
                  <label className="mb-1 block font-medium">
                    Offer Banner Image *
                  </label>
                  <div className="flex flex-wrap items-center gap-2">
                    <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3.5 py-2 text-xs font-medium hover:border-[var(--accent-primary)]">
                      <Upload className="h-3.5 w-3.5" />
                      <span>
                        {uploadingOfferImage
                          ? "Uploading..."
                          : "Upload Banner Image"}
                      </span>
                      <input
                        type="file"
                        accept="image/*"
                        disabled={uploadingOfferImage}
                        onChange={handleOfferImageUpload}
                        className="hidden"
                      />
                    </label>
                    <input
                      type="text"
                      value={offerForm.bannerUrl}
                      onChange={(e) =>
                        setOfferForm({
                          ...offerForm,
                          bannerUrl: e.target.value,
                        })
                      }
                      placeholder="Or paste image URL..."
                      className="h-9 flex-1 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3"
                    />
                  </div>
                  {offerForm.bannerUrl && (
                    <div className="mt-2.5 overflow-hidden rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)]">
                      <img
                        src={offerForm.bannerUrl}
                        alt="Offer banner preview"
                        className="max-h-44 w-full object-cover"
                      />
                    </div>
                  )}
                </div>

                <div>
                  <label className="mb-1.5 block font-medium">
                    Offer Time Limit (How long it stays live for customers) *
                  </label>
                  <div className="grid grid-cols-4 gap-2">
                    <div>
                      <span className="mb-1 block text-[10px] text-[var(--text-secondary)]">
                        Days
                      </span>
                      <input
                        type="number"
                        min={0}
                        max={365}
                        value={offerForm.days}
                        onChange={(e) =>
                          setOfferForm({ ...offerForm, days: e.target.value })
                        }
                        className="h-10 w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-2.5 font-mono"
                      />
                    </div>
                    <div>
                      <span className="mb-1 block text-[10px] text-[var(--text-secondary)]">
                        Hours
                      </span>
                      <input
                        type="number"
                        min={0}
                        max={23}
                        value={offerForm.hours}
                        onChange={(e) =>
                          setOfferForm({ ...offerForm, hours: e.target.value })
                        }
                        className="h-10 w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-2.5 font-mono"
                      />
                    </div>
                    <div>
                      <span className="mb-1 block text-[10px] text-[var(--text-secondary)]">
                        Minutes
                      </span>
                      <input
                        type="number"
                        min={0}
                        max={59}
                        value={offerForm.minutes}
                        onChange={(e) =>
                          setOfferForm({
                            ...offerForm,
                            minutes: e.target.value,
                          })
                        }
                        className="h-10 w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-2.5 font-mono"
                      />
                    </div>
                    <div>
                      <span className="mb-1 block text-[10px] text-[var(--text-secondary)]">
                        Seconds
                      </span>
                      <input
                        type="number"
                        min={0}
                        max={59}
                        value={offerForm.seconds}
                        onChange={(e) =>
                          setOfferForm({
                            ...offerForm,
                            seconds: e.target.value,
                          })
                        }
                        className="h-10 w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-2.5 font-mono"
                      />
                    </div>
                  </div>
                </div>

                <div>
                  <label className="mb-1 block font-medium">
                    Show After (Seconds on website, 10–20s recommended)
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={120}
                    value={offerForm.delaySecs}
                    onChange={(e) =>
                      setOfferForm({ ...offerForm, delaySecs: e.target.value })
                    }
                    className="h-10 w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3 font-mono"
                  />
                </div>

                <button
                  type="submit"
                  disabled={savingOffer || uploadingOfferImage || !offerForm.bannerUrl}
                  className="anvi-interactive inline-flex h-11 w-full items-center justify-center gap-2 rounded-full bg-[var(--bg-dark)] text-xs font-medium text-[var(--text-on-dark)] hover:bg-[var(--accent-primary)] disabled:opacity-50"
                >
                  <Plus className="h-4 w-4" />
                  <span>{savingOffer ? "Publishing..." : "Publish Offer"}</span>
                </button>
              </form>
            </div>

            <div className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6 lg:col-span-7">
              <h2 className="font-serif text-2xl font-semibold">
                Active &amp; Past Offers ({offers.length})
              </h2>
              <p className="mt-1 text-xs text-[var(--text-secondary)]">
                The newest active, non-expired offer is shown once per visitor
                on the storefront.
              </p>

              <div className="mt-5 space-y-4">
                {offers.length === 0 ? (
                  <p className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-6 text-center text-xs text-[var(--text-secondary)]">
                    No offers created yet. Use the form on the left to publish
                    your first offer banner.
                  </p>
                ) : (
                  offers.map((offer) => {
                    const expired =
                      new Date(offer.expiresAt).getTime() <= nowMs;
                    return (
                      <div
                        key={offer.id}
                        className="flex flex-col gap-4 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-4 sm:flex-row sm:items-center"
                      >
                        <img
                          src={offer.bannerUrl}
                          alt={offer.title}
                          className="h-24 w-full shrink-0 rounded-lg object-cover sm:w-36"
                        />
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span
                              className={`rounded-full px-2.5 py-0.5 text-[10px] font-semibold uppercase ${
                                expired
                                  ? "bg-red-100 text-red-700"
                                  : offer.isActive
                                    ? "bg-emerald-100 text-emerald-800"
                                    : "bg-amber-100 text-amber-800"
                              }`}
                            >
                              {expired
                                ? "Expired"
                                : offer.isActive
                                  ? "Live"
                                  : "Paused"}
                            </span>
                            <span className="font-mono text-[11px] text-[var(--text-secondary)]">
                              Delay: {offer.delaySecs}s
                            </span>
                          </div>
                          <h3 className="mt-1 truncate text-sm font-semibold text-[var(--text-primary)]">
                            {offer.title}
                          </h3>
                          {offer.description && (
                            <p className="mt-0.5 line-clamp-2 text-xs text-[var(--text-secondary)]">
                              {offer.description}
                            </p>
                          )}
                          <p className="mt-1 font-mono text-[11px] text-[var(--text-secondary)]">
                            Ends:{" "}
                            {new Date(offer.expiresAt).toLocaleString("en-IN")}
                          </p>
                        </div>
                        <div className="flex shrink-0 items-center gap-2">
                          <button
                            type="button"
                            onClick={() =>
                              handleToggleOffer(offer.id, !offer.isActive)
                            }
                            className="rounded-full border border-[var(--border-strong)] px-3 py-1.5 text-xs font-medium hover:border-[var(--accent-primary)]"
                          >
                            {offer.isActive ? "Pause" : "Resume"}
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteOffer(offer.id)}
                            aria-label={`Delete ${offer.title}`}
                            className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-red-200 text-red-600 hover:bg-red-50"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          </section>
        )}

        {/* TAB: Customer Customizations */}
        {tab === "customizations" && (
          <section className="mt-6 space-y-4">
            {customizations.length === 0 ? (
              <div className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-10 text-center text-sm text-[var(--text-secondary)]">
                No customization requests submitted yet.
              </div>
            ) : (
              customizations.map((req) => (
                <div
                  key={req.id}
                  className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5"
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-sm font-semibold text-[var(--text-primary)]">
                          {req.customerName}
                        </span>
                        <span className="font-mono text-xs text-[var(--accent-primary)]">
                          {req.phone}
                        </span>
                        {req.email && (
                          <span className="text-xs text-[var(--text-secondary)]">
                            &middot; {req.email}
                          </span>
                        )}
                      </div>
                      {(req.itemCode || req.productName) && (
                        <p className="mt-1 font-mono text-xs text-[var(--accent-gold)]">
                          Style:{" "}
                          {[req.itemCode, req.productName]
                            .filter(Boolean)
                            .join(" — ")}
                        </p>
                      )}
                      <p className="mt-2 text-sm leading-relaxed text-[var(--text-primary)]">
                        {req.requirements}
                      </p>
                      <p className="mt-2 font-mono text-[11px] text-[var(--text-secondary)]">
                        Submitted:{" "}
                        {new Date(req.createdAt).toLocaleString("en-IN")}
                      </p>
                    </div>
                    <select
                      value={req.status}
                      onChange={async (e) => {
                        const next = e.target.value;
                        const res = await fetch("/api/customizations", {
                          method: "PATCH",
                          headers: { "Content-Type": "application/json" },
                          body: JSON.stringify({ id: req.id, status: next }),
                        });
                        if (res.ok) {
                          setCustomizations((prev) =>
                            prev.map((c) =>
                              c.id === req.id ? { ...c, status: next } : c
                            )
                          );
                        }
                      }}
                      className="h-9 rounded-full border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3 text-xs font-medium"
                    >
                      <option value="NEW">NEW</option>
                      <option value="REVIEWED">REVIEWED</option>
                      <option value="COMPLETED">COMPLETED</option>
                    </select>
                  </div>
                </div>
              ))
            )}
          </section>
        )}

        {/* TAB 3: Orders & Confirmation Emails */}
        {tab === "orders" && (
          <section className="mt-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-4 py-3 text-xs">
              <span className="text-[var(--text-secondary)]">
                Need a fresh start for testing customer logins?
              </span>
              <button
                type="button"
                onClick={async () => {
                  if (
                    !window.confirm(
                      "Delete all saved customer login records from the database? Orders will be preserved."
                    )
                  ) {
                    return;
                  }
                  const res = await fetch("/api/admin/customers", {
                    method: "DELETE",
                  });
                  const d = await res.json();
                  if (res.ok) {
                    alert(
                      `Deleted ${d.deletedCount ?? 0} customer login record(s). New signups will store cleanly.`
                    );
                  } else {
                    alert(d.error || "Failed to clear customer logins.");
                  }
                }}
                className="inline-flex items-center gap-1.5 rounded-full border border-[var(--status-danger)] px-3.5 py-1.5 text-[11px] font-semibold text-[var(--status-danger)] hover:bg-[var(--status-danger)] hover:text-white"
              >
                <Trash2 className="h-3.5 w-3.5" />
                <span>Clear All Customer Login Records</span>
              </button>
            </div>
            {orders.length === 0 ? (
              <div className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-10 text-center text-sm text-[var(--text-secondary)]">
                No orders placed yet. Complete a test checkout to see Orders and
                Dual Confirmation Emails here.
              </div>
            ) : (
              orders.map((order) => (
                <div
                  key={order.id}
                  className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6"
                >
                  <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[var(--border-hairline)] pb-4">
                    <div>
                      <p className="font-mono text-sm font-semibold">
                        {order.orderNumber}
                      </p>
                      <p className="text-xs text-[var(--text-secondary)]">
                        {order.customerName} ({order.customerPhone} &middot;{" "}
                        {order.customerEmail})
                      </p>
                      <p className="mt-0.5 text-[11px] text-[var(--text-secondary)]">
                        {[
                          order.shippingAddress,
                          order.city,
                          order.state,
                          order.pincode,
                        ]
                          .filter(Boolean)
                          .join(", ")}
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2.5">
                      <span className="text-sm font-semibold">
                        {formatINR(order.totalPaise)}
                      </span>
                      <select
                        value={order.status}
                        onChange={(e) =>
                          handleOrderStatusChange(order.id, e.target.value, {
                            courierName: order.courierName || "",
                            trackingNumber: order.trackingNumber || "",
                            trackingNote: order.trackingNote || "",
                          })
                        }
                        aria-label={`Order status for ${order.orderNumber}`}
                        className="h-9 rounded-full border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3 text-xs font-medium"
                      >
                        {["PENDING", "PAID", "PACKED", "SHIPPED", "DELIVERED", "CANCELLED"].map(
                          (st) => (
                            <option key={st} value={st}>
                              {st}
                            </option>
                          )
                        )}
                      </select>
                    </div>
                  </div>

                  <div className="mt-3 grid grid-cols-1 gap-2.5 border-b border-[var(--border-hairline)] pb-3 text-xs sm:grid-cols-12">
                    <div className="sm:col-span-3">
                      <label className="mb-1 block text-[11px] font-medium text-[var(--text-secondary)]">
                        Delivery Partner
                      </label>
                      <select
                        value={order.courierName || ""}
                        onChange={(e) =>
                          handleOrderStatusChange(order.id, order.status, {
                            courierName: e.target.value,
                            trackingNumber: order.trackingNumber || "",
                            trackingNote: order.trackingNote || "",
                          })
                        }
                        aria-label={`Courier for ${order.orderNumber}`}
                        className="h-8 w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-2.5 text-xs"
                      >
                        <option value="">Select Courier...</option>
                        {COURIER_OPTIONS.map((c) => (
                          <option key={c.id} value={c.id}>
                            {c.label}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="sm:col-span-4">
                      <label className="mb-1 block text-[11px] font-medium text-[var(--text-secondary)]">
                        AWB / Tracking No.
                      </label>
                      <input
                        type="text"
                        defaultValue={order.trackingNumber || ""}
                        onBlur={(e) => {
                          const val = e.target.value.trim();
                          if (val !== (order.trackingNumber || "")) {
                            handleOrderStatusChange(order.id, order.status, {
                              courierName: order.courierName || "",
                              trackingNumber: val,
                              trackingNote: order.trackingNote || "",
                            });
                          }
                        }}
                        placeholder="e.g. D12345678 (auto-links courier)"
                        className="h-8 w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-2.5 font-mono text-xs"
                      />
                    </div>

                    <div className="sm:col-span-5">
                      <label className="mb-1 block text-[11px] font-medium text-[var(--text-secondary)]">
                        Optional Update Note
                      </label>
                      <input
                        type="text"
                        defaultValue={order.trackingNote || ""}
                        onBlur={(e) => {
                          const val = e.target.value.trim();
                          if (val !== (order.trackingNote || "")) {
                            handleOrderStatusChange(order.id, order.status, {
                              courierName: order.courierName || "",
                              trackingNumber: order.trackingNumber || "",
                              trackingNote: val,
                            });
                          }
                        }}
                        placeholder="e.g. Packed & dispatched from Hyderabad"
                        className="h-8 w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-2.5 text-xs"
                      />
                    </div>
                  </div>

                  <div className="mt-4 flex flex-wrap items-center justify-between gap-4 text-xs">
                    <div className="space-y-1">
                      {order.items.map((it) => (
                        <p key={it.id} className="text-[var(--text-secondary)]">
                          <span className="font-mono text-[var(--text-primary)]">
                            {it.itemCode}
                          </span>{" "}
                          {it.productName} &times; {it.quantity} (
                          {formatINR(it.lineTotalPaise)})
                        </p>
                      ))}
                    </div>

                    <div className="flex flex-wrap gap-2">
                      {order.emails.map((em) => (
                        <button
                          key={em.id}
                          type="button"
                          onClick={() => setSelectedEmail(em)}
                          className="anvi-interactive inline-flex items-center gap-1.5 rounded-full border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-3 py-1.5 text-xs font-medium hover:border-[var(--accent-primary)]"
                        >
                          <Mail className="h-3.5 w-3.5 text-[var(--accent-primary)]" />
                          <span>
                            {em.recipientRole === "CUSTOMER"
                              ? "Customer Receipt"
                              : "Owner Alert"}
                          </span>
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              ))
            )}
          </section>
        )}

        {/* TAB 4: White-Label Store Settings */}
        {tab === "settings" && (
          <section className="mt-6">
            <form
              onSubmit={handleSaveSettings}
              className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6"
            >
              <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[var(--border-hairline)] pb-4">
                <div>
                  <h2 className="font-serif text-2xl font-semibold">
                    White-Label Store Settings
                  </h2>
                  <p className="mt-1 text-xs text-[var(--text-secondary)]">
                    Customize brand identity, theme colors, hero copy,
                    categories, and shipping rules for any vendor without
                    editing code.
                  </p>
                </div>
                <button
                  type="submit"
                  disabled={savingSettings}
                  className="anvi-interactive rounded-full bg-[var(--accent-primary)] px-6 py-2.5 text-xs font-semibold text-white hover:bg-[var(--accent-primary-hover)] disabled:opacity-50"
                >
                  {savingSettings ? "Saving..." : "Save Store Settings"}
                </button>
              </div>

              {settingsMsg && (
                <p className="mt-4 rounded-xl bg-[var(--bg-subtle)] px-4 py-3 text-xs font-medium text-[var(--text-primary)]">
                  {settingsMsg}
                </p>
              )}

              <div className="mt-6 grid grid-cols-1 gap-5 text-xs sm:grid-cols-2 lg:grid-cols-3">
                <div>
                  <label className="mb-1 block font-medium">Store Name</label>
                  <input
                    required
                    value={settingsForm.storeName}
                    onChange={(e) =>
                      setSettingsForm({
                        ...settingsForm,
                        storeName: e.target.value,
                      })
                    }
                    className="h-10 w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-medium">
                    Owner Alert Email
                  </label>
                  <input
                    required
                    type="email"
                    value={settingsForm.ownerEmail}
                    onChange={(e) =>
                      setSettingsForm({
                        ...settingsForm,
                        ownerEmail: e.target.value,
                      })
                    }
                    className="h-10 w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-medium">
                    Support Phone / WhatsApp
                  </label>
                  <input
                    value={settingsForm.supportPhone}
                    onChange={(e) =>
                      setSettingsForm({
                        ...settingsForm,
                        supportPhone: e.target.value,
                      })
                    }
                    placeholder="+91 98765 43210"
                    className="h-10 w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="mb-1 block font-medium">
                    Announcement Bar Text
                  </label>
                  <input
                    value={settingsForm.announcementText}
                    onChange={(e) =>
                      setSettingsForm({
                        ...settingsForm,
                        announcementText: e.target.value,
                      })
                    }
                    className="h-10 w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-medium">
                    Brand Title Font Style
                  </label>
                  <select
                    value={settingsForm.brandFont}
                    onChange={(e) =>
                      setSettingsForm({
                        ...settingsForm,
                        brandFont: e.target.value,
                      })
                    }
                    className="h-10 w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3"
                  >
                    <option value="playfair">
                      Playfair Display (Classic Editorial Serif)
                    </option>
                    <option value="cormorant">
                      Cormorant Garamond (Luxury Heritage Serif)
                    </option>
                    <option value="jakarta">
                      Plus Jakarta Sans (Modern Clean Sans)
                    </option>
                    <option value="georgia">
                      Georgia Royal (Timeless Serif)
                    </option>
                    <option value="mono">
                      JetBrains Mono (Minimalist Studio)
                    </option>
                  </select>
                </div>
                <div>
                  <label className="mb-1 block font-medium">
                    GSTIN (Optional)
                  </label>
                  <input
                    value={settingsForm.gstin}
                    onChange={(e) =>
                      setSettingsForm({
                        ...settingsForm,
                        gstin: e.target.value,
                      })
                    }
                    placeholder="29ABCDE1234F1Z5"
                    className="h-10 w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3 font-mono"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-medium">Hero Title</label>
                  <input
                    required
                    value={settingsForm.heroTitle}
                    onChange={(e) =>
                      setSettingsForm({
                        ...settingsForm,
                        heroTitle: e.target.value,
                      })
                    }
                    className="h-10 w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-medium">
                    Hero Highlight (Italic)
                  </label>
                  <input
                    value={settingsForm.heroHighlight}
                    onChange={(e) =>
                      setSettingsForm({
                        ...settingsForm,
                        heroHighlight: e.target.value,
                      })
                    }
                    className="h-10 w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-medium">
                    Featured Item Code
                  </label>
                  <input
                    required
                    value={settingsForm.heroItemCode}
                    onChange={(e) =>
                      setSettingsForm({
                        ...settingsForm,
                        heroItemCode: e.target.value,
                      })
                    }
                    className="h-10 w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3 font-mono"
                  />
                </div>
                <div className="sm:col-span-2 lg:col-span-3">
                  <label className="mb-1 block font-medium">
                    Hero Subtitle
                  </label>
                  <textarea
                    rows={2}
                    required
                    value={settingsForm.heroSubtitle}
                    onChange={(e) =>
                      setSettingsForm({
                        ...settingsForm,
                        heroSubtitle: e.target.value,
                      })
                    }
                    className="w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] p-3"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="mb-1 block font-medium">
                    Navigation Categories (comma-separated)
                  </label>
                  <input
                    required
                    value={settingsForm.navCategories}
                    onChange={(e) =>
                      setSettingsForm({
                        ...settingsForm,
                        navCategories: e.target.value,
                      })
                    }
                    placeholder="Sarees, Kurta Sets, Anarkalis, Festive Wear"
                    className="h-10 w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-medium">
                    Quick Lookup Sample Codes
                  </label>
                  <input
                    value={settingsForm.sampleCodes}
                    onChange={(e) =>
                      setSettingsForm({
                        ...settingsForm,
                        sampleCodes: e.target.value,
                      })
                    }
                    placeholder="ANV-101, ANV-102"
                    className="h-10 w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3 font-mono"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-medium">
                    Primary Brand Color
                  </label>
                  <div className="flex gap-2">
                    <input
                      type="color"
                      value={settingsForm.primaryColor}
                      onChange={(e) =>
                        setSettingsForm({
                          ...settingsForm,
                          primaryColor: e.target.value,
                        })
                      }
                      className="h-10 w-12 cursor-pointer rounded border border-[var(--border-strong)]"
                    />
                    <input
                      value={settingsForm.primaryColor}
                      onChange={(e) =>
                        setSettingsForm({
                          ...settingsForm,
                          primaryColor: e.target.value,
                        })
                      }
                      className="h-10 flex-1 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3 font-mono"
                    />
                  </div>
                </div>
                <div>
                  <label className="mb-1 block font-medium">
                    Accent Highlight Color
                  </label>
                  <div className="flex gap-2">
                    <input
                      type="color"
                      value={settingsForm.accentColor}
                      onChange={(e) =>
                        setSettingsForm({
                          ...settingsForm,
                          accentColor: e.target.value,
                        })
                      }
                      className="h-10 w-12 cursor-pointer rounded border border-[var(--border-strong)]"
                    />
                    <input
                      value={settingsForm.accentColor}
                      onChange={(e) =>
                        setSettingsForm({
                          ...settingsForm,
                          accentColor: e.target.value,
                        })
                      }
                      className="h-10 flex-1 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3 font-mono"
                    />
                  </div>
                </div>
                <div>
                  <label className="mb-1 block font-medium">
                    Hero Banner Background
                  </label>
                  <div className="flex gap-2">
                    <input
                      type="color"
                      value={settingsForm.bannerBgColor}
                      onChange={(e) =>
                        setSettingsForm({
                          ...settingsForm,
                          bannerBgColor: e.target.value,
                        })
                      }
                      className="h-10 w-12 cursor-pointer rounded border border-[var(--border-strong)]"
                    />
                    <input
                      value={settingsForm.bannerBgColor}
                      onChange={(e) =>
                        setSettingsForm({
                          ...settingsForm,
                          bannerBgColor: e.target.value,
                        })
                      }
                      className="h-10 flex-1 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3 font-mono"
                    />
                  </div>
                </div>
                <div>
                  <label className="mb-1 block font-medium">
                    Free Shipping Above (₹)
                  </label>
                  <input
                    type="number"
                    min={0}
                    required
                    value={settingsForm.freeShippingRupees}
                    onChange={(e) =>
                      setSettingsForm({
                        ...settingsForm,
                        freeShippingRupees: e.target.value,
                      })
                    }
                    className="h-10 w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-medium">
                    Standard Shipping Fee (₹)
                  </label>
                  <input
                    type="number"
                    min={0}
                    required
                    value={settingsForm.standardShippingRupees}
                    onChange={(e) =>
                      setSettingsForm({
                        ...settingsForm,
                        standardShippingRupees: e.target.value,
                      })
                    }
                    className="h-10 w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3"
                  />
                </div>
                <div className="sm:col-span-2 mt-2 border-t border-[var(--border-hairline)] pt-4">
                  <h3 className="font-serif text-lg font-semibold text-[var(--text-primary)]">
                    Editorial Pages (About Us, Fabric Care &amp; Terms)
                  </h3>
                  <p className="mt-0.5 text-[11px] text-[var(--text-secondary)]">
                    These sections appear in your footer and store policies page.
                  </p>
                </div>
                <div className="sm:col-span-2">
                  <label className="mb-1 block font-medium">About Us</label>
                  <textarea
                    rows={3}
                    value={settingsForm.aboutUsText}
                    onChange={(e) =>
                      setSettingsForm({
                        ...settingsForm,
                        aboutUsText: e.target.value,
                      })
                    }
                    className="w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] p-3"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="mb-1 block font-medium">Fabric Care</label>
                  <textarea
                    rows={4}
                    value={settingsForm.fabricCareText}
                    onChange={(e) =>
                      setSettingsForm({
                        ...settingsForm,
                        fabricCareText: e.target.value,
                      })
                    }
                    className="w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] p-3"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="mb-1 block font-medium">
                    Terms &amp; Conditions
                  </label>
                  <textarea
                    rows={4}
                    value={settingsForm.termsText}
                    onChange={(e) =>
                      setSettingsForm({
                        ...settingsForm,
                        termsText: e.target.value,
                      })
                    }
                    className="w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] p-3"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="mb-1 block font-medium">
                    Shipping Description (Live on Product &amp; Policy Pages)
                  </label>
                  <textarea
                    rows={2}
                    value={settingsForm.shippingDescription}
                    onChange={(e) =>
                      setSettingsForm({
                        ...settingsForm,
                        shippingDescription: e.target.value,
                      })
                    }
                    className="w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] p-3"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="mb-1 block font-medium">
                    Delivery Description (Live on Product &amp; Policy Pages)
                  </label>
                  <textarea
                    rows={2}
                    value={settingsForm.deliveryDescription}
                    onChange={(e) =>
                      setSettingsForm({
                        ...settingsForm,
                        deliveryDescription: e.target.value,
                      })
                    }
                    className="w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] p-3"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="mb-1 block font-medium">
                    Returns Description (Live on Product &amp; Policy Pages)
                  </label>
                  <textarea
                    rows={2}
                    value={settingsForm.returnsDescription}
                    onChange={(e) =>
                      setSettingsForm({
                        ...settingsForm,
                        returnsDescription: e.target.value,
                      })
                    }
                    className="w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] p-3"
                  />
                </div>
                <div className="sm:col-span-2 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] p-4">
                  <p className="font-semibold text-[var(--text-primary)]">
                    Category Shipping Charges (₹)
                  </p>
                  <p className="mt-0.5 text-[11px] text-[var(--text-secondary)]">
                    Applies to all products in each category unless a product has its own custom shipping override.
                  </p>
                  <div className="mt-3 space-y-2.5">
                    {Object.keys(DEFAULT_CATEGORY_SHIPPING_RATES).map((cat) => {
                      const rates =
                        (settingsForm.shippingRates as CategoryShippingRatesMap)?.[cat] ||
                        DEFAULT_CATEGORY_SHIPPING_RATES[cat];
                      return (
                        <div
                          key={cat}
                          className="grid grid-cols-1 items-center gap-2 rounded-lg border border-[var(--border-hairline)] bg-white p-2.5 sm:grid-cols-12"
                        >
                          <span className="text-xs font-semibold text-[var(--text-primary)] sm:col-span-4">
                            {cat}
                          </span>
                          {(
                            [
                              ["HYD", "Hyd ₹"],
                              ["AP_TS", "AP/TS ₹"],
                              ["METRO", "Metros ₹"],
                              ["NON_METRO", "Non-Metros ₹"],
                            ] as const
                          ).map(([zoneKey, label]) => (
                            <div key={zoneKey} className="sm:col-span-2">
                              <label className="mb-0.5 block text-[10px] text-[var(--text-secondary)]">
                                {label}
                              </label>
                              <input
                                type="number"
                                min="0"
                                value={rates[zoneKey]}
                                onChange={(e) => {
                                  const num = Math.max(0, Number(e.target.value) || 0);
                                  setSettingsForm((prev) => ({
                                    ...prev,
                                    shippingRates: {
                                      ...prev.shippingRates,
                                      [cat]: {
                                        ...rates,
                                        [zoneKey]: num,
                                      },
                                    },
                                  }));
                                }}
                                className="h-8 w-full rounded border border-[var(--border-strong)] px-2 text-xs"
                              />
                            </div>
                          ))}
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            </form>
          </section>
        )}

        {/* Email Preview Modal */}
        {selectedEmail && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
            <div className="flex max-h-[85vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)]">
              <div className="flex items-center justify-between border-b border-[var(--border-hairline)] px-6 py-4">
                <div>
                  <p className="font-mono text-[11px] text-[var(--text-secondary)]">
                    TO: {selectedEmail.toEmail} ({selectedEmail.status})
                  </p>
                  <p className="text-sm font-semibold">{selectedEmail.subject}</p>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedEmail(null)}
                  className="rounded-full border border-[var(--border-hairline)] px-3 py-1 text-xs font-medium"
                >
                  Close
                </button>
              </div>
              <div
                className="flex-1 overflow-y-auto p-4"
                dangerouslySetInnerHTML={{ __html: selectedEmail.htmlBody }}
              />
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
