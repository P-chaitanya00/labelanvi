import { z } from "zod";

export const CheckoutItemSchema = z.object({
  productId: z.string().min(1),
  quantity: z.number().int().min(1).max(50),
  includePant: z.boolean().optional().default(false),
});

export const CheckoutSchema = z.object({
  idempotencyKey: z.string().min(8).max(128),
  customerName: z.string().trim().min(2, "Full name is required").max(100),
  customerEmail: z
    .string()
    .trim()
    .email("Valid email is required")
    .regex(
      /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/,
      "Enter a valid personal or business email address"
    ),
  customerPhone: z
    .string()
    .trim()
    .regex(/^\d{10}$/, "Phone number must be exactly 10 digits"),
  shippingAddress: z
    .string()
    .trim()
    .min(5, "Complete street address is required")
    .max(300),
  city: z.string().trim().min(2, "City is required").max(80),
  country: z.string().trim().min(2, "Country is required").max(80).optional().default("India"),
  state: z.string().trim().min(2, "State is required").max(80),
  pincode: z
    .string()
    .trim()
    .min(3, "Enter a valid PIN / Postal code")
    .max(12, "Enter a valid PIN / Postal code"),
  couponCode: z.string().trim().max(30).optional().default(""),
  items: z.array(CheckoutItemSchema).min(1, "Cart cannot be empty").max(50),
}).refine(
  (d) => d.country !== "India" || /^\d{6}$/.test(d.pincode),
  { message: "Enter a valid 6-digit Indian PIN code", path: ["pincode"] }
);

export const ProductUpsertSchema = z.object({
  itemCode: z
    .string()
    .trim()
    .min(2)
    .max(40)
    .transform((v) => v.toUpperCase()),
  name: z.string().trim().min(2).max(140),
  description: z.string().trim().min(4).max(2000),
  category: z.string().trim().min(2).max(60),
  subCategory: z.string().trim().max(80).optional().default(""),
  blouseType: z
    .enum(["NA", "With Blouse", "Without Blouse"])
    .optional()
    .default("NA"),
  stitchingType: z
    .enum(["NA", "Stitched", "Unstitched"])
    .optional()
    .default("NA"),
  pieceType: z.enum(["NA", "2 Piece", "3 Piece"]).optional().default("NA"),
  pantAvailable: z.boolean().optional().default(false),
  pantPriceRupees: z.number().min(0).max(50000).optional().default(0),
  mrpRupees: z.number().positive(),
  priceRupees: z.number().positive(),
  gstRate: z.number().int().min(0).max(28).default(18),
  stock: z.number().int().min(0).max(100000),
  imageUrl: z.string().trim().optional().default(""),
  extraImages: z.array(z.string().trim()).max(3).optional().default([]),
  shippingRatesJson: z.string().trim().max(500).optional().default(""),
  isActive: z.boolean().optional().default(true),
  showInCatalog: z.boolean().optional().default(true),
  isClearance: z.boolean().optional().default(false),
});

export const OrderStatusSchema = z.object({
  status: z.enum(["PENDING", "PAID", "PACKED", "SHIPPED", "DELIVERED", "CANCELLED"]),
  courierName: z.string().trim().max(60).optional(),
  trackingNumber: z.string().trim().max(80).optional(),
  trackingNote: z.string().trim().max(240).optional(),
});

export const ProductReviewSchema = z.object({
  productId: z.string().min(1, "Product is required"),
  reviewerName: z
    .string()
    .trim()
    .min(2, "Please enter your name (at least 2 characters)")
    .max(80, "Name must be 80 characters or fewer"),
  rating: z
    .number()
    .min(1, "Please select a rating")
    .max(5, "Rating cannot exceed 5")
    .refine((v) => Math.round(v * 2) === v * 2, {
      message: "Rating must be in 0.5 star steps",
    }),
  comment: z
    .string()
    .trim()
    .min(5, "Please write at least 5 characters")
    .max(600, "Review must be 600 characters or fewer"),
});
