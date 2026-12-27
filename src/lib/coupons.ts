import { prisma } from "./prisma";
import { ensureCouponTable } from "./ensure-coupon-table";
import { formatINR } from "./format";

export type CouponRuleType = "FIRST_ORDER" | "SECOND_ORDER" | "MIN_ITEMS" | "ALL";
export type CouponDiscountType = "PERCENT" | "FLAT";

export interface CouponEvaluationResult {
  valid: boolean;
  reason?: string;
  couponCode: string;
  title?: string;
  ruleType?: string;
  discountType?: string;
  discountValue?: number;
  discountPaise: number;
}

export async function getCustomerCompletedOrderCount(params: {
  customerId?: string | null;
  customerPhone?: string | null;
  customerEmail?: string | null;
}): Promise<number> {
  const filters: Array<Record<string, unknown>> = [];
  if (params.customerId) filters.push({ customerId: params.customerId });
  if (params.customerPhone) filters.push({ customerPhone: params.customerPhone });
  if (params.customerEmail) {
    filters.push({ customerEmail: params.customerEmail.trim().toLowerCase() });
  }
  if (filters.length === 0) return 0;

  return prisma.order.count({
    where: {
      OR: filters,
      status: { in: ["PAID", "PACKED", "SHIPPED", "DELIVERED"] },
    },
  });
}

export function computeCouponDiscountPaise(params: {
  discountType: string;
  discountValue: number;
  maxDiscountPaise: number;
  subtotalPaise: number;
}): number {
  const { discountType, discountValue, maxDiscountPaise, subtotalPaise } = params;
  if (subtotalPaise <= 0 || discountValue <= 0) return 0;

  let rawDiscount = 0;
  if (discountType === "PERCENT") {
    const pct = Math.min(90, Math.max(1, discountValue));
    rawDiscount = Math.round((subtotalPaise * pct) / 100);
    if (maxDiscountPaise > 0) {
      rawDiscount = Math.min(rawDiscount, maxDiscountPaise);
    }
  } else {
    rawDiscount = discountValue;
  }

  // Keep at least 100 paise (₹1) payable on any positive subtotal so Razorpay never rejects ₹0
  const maxAllowed = Math.max(0, subtotalPaise - 100);
  return Math.max(0, Math.min(rawDiscount, maxAllowed));
}

export async function evaluateCoupon(params: {
  code: string;
  customerId?: string | null;
  customerPhone?: string | null;
  customerEmail?: string | null;
  subtotalPaise: number;
  totalQty: number;
}): Promise<CouponEvaluationResult> {
  const normalizedCode = params.code.trim().toUpperCase();
  if (!normalizedCode) {
    return { valid: false, reason: "Enter a coupon code.", couponCode: "", discountPaise: 0 };
  }

  await ensureCouponTable();

  const coupon = await prisma.coupon.findUnique({
    where: { code: normalizedCode },
  });

  if (!coupon || !coupon.isActive) {
    return {
      valid: false,
      reason: "Invalid or inactive coupon code.",
      couponCode: normalizedCode,
      discountPaise: 0,
    };
  }

  if (coupon.expiresAt && coupon.expiresAt.getTime() < Date.now()) {
    return {
      valid: false,
      reason: "This coupon has expired.",
      couponCode: normalizedCode,
      discountPaise: 0,
    };
  }

  if (params.totalQty < coupon.minItems) {
    return {
      valid: false,
      reason: `Add at least ${coupon.minItems} items to use ${coupon.code} (1+1 / multi-item offer).`,
      couponCode: normalizedCode,
      discountPaise: 0,
    };
  }

  if (params.subtotalPaise < coupon.minOrderPaise) {
    return {
      valid: false,
      reason: `Minimum order value of ${formatINR(coupon.minOrderPaise)} required for ${coupon.code}.`,
      couponCode: normalizedCode,
      discountPaise: 0,
    };
  }

  if (coupon.ruleType === "FIRST_ORDER" || coupon.ruleType === "SECOND_ORDER") {
    const completedCount = await getCustomerCompletedOrderCount({
      customerId: params.customerId,
      customerPhone: params.customerPhone,
      customerEmail: params.customerEmail,
    });

    if (coupon.ruleType === "FIRST_ORDER" && completedCount !== 0) {
      return {
        valid: false,
        reason: `${coupon.code} is valid only on your 1st order (you have ${completedCount} completed order${completedCount === 1 ? "" : "s"}).`,
        couponCode: normalizedCode,
        discountPaise: 0,
      };
    }

    if (coupon.ruleType === "SECOND_ORDER" && completedCount !== 1) {
      return {
        valid: false,
        reason:
          completedCount === 0
            ? `${coupon.code} unlocks on your 2nd order.`
            : `${coupon.code} is valid only on your 2nd order (you already have ${completedCount} completed orders).`,
        couponCode: normalizedCode,
        discountPaise: 0,
      };
    }
  }

  const discountPaise = computeCouponDiscountPaise({
    discountType: coupon.discountType,
    discountValue: coupon.discountValue,
    maxDiscountPaise: coupon.maxDiscountPaise,
    subtotalPaise: params.subtotalPaise,
  });

  return {
    valid: true,
    couponCode: coupon.code,
    title: coupon.title,
    ruleType: coupon.ruleType,
    discountType: coupon.discountType,
    discountValue: coupon.discountValue,
    discountPaise,
  };
}
