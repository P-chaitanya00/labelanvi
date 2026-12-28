import { Resend } from "resend";
import { prisma } from "./prisma";
import { escapeHtml, formatINR } from "./format";
import { getStoreConfig } from "./store-config";
import { buildCourierTrackingUrl } from "./couriers";
import type { Order } from "@prisma/client";
import type { OrderLineItem } from "./order-items";
import type { StoreConfig } from "@/config/store";

type OrderWithItems = Order & { items: OrderLineItem[] };

function buildOrderReceiptHtml(
  order: OrderWithItems,
  recipientRole: "CUSTOMER" | "OWNER",
  config: StoreConfig
): string {
  const storeName = config.storeName;
  const rowsHtml = order.items
    .map(
      (item) => `
      <tr>
        <td style="padding:12px 8px;border-bottom:1px solid #E6E1D9;font-size:14px;color:#141413;">
          <div style="font-weight:600;">${escapeHtml(item.productName)}</div>
          <div style="font-family:monospace;font-size:12px;color:#6B6863;">Code: ${escapeHtml(item.itemCode)} · GST ${item.gstRate}%</div>
        </td>
        <td style="padding:12px 8px;border-bottom:1px solid #E6E1D9;text-align:center;font-size:14px;color:#141413;">${item.quantity}</td>
        <td style="padding:12px 8px;border-bottom:1px solid #E6E1D9;text-align:right;font-size:14px;color:#141413;">${formatINR(item.unitPricePaise)}</td>
        <td style="padding:12px 8px;border-bottom:1px solid #E6E1D9;text-align:right;font-weight:600;font-size:14px;color:#141413;">${formatINR(item.lineTotalPaise)}</td>
      </tr>`
    )
    .join("");

  const heading =
    recipientRole === "CUSTOMER"
      ? `Your order is confirmed, ${escapeHtml(order.customerName)}`
      : `New paid order received — ${escapeHtml(order.orderNumber)}`;

  const intro =
    recipientRole === "CUSTOMER"
      ? `Thank you for shopping with ${escapeHtml(storeName)}. Your payment has been verified and we are preparing your items for dispatch.`
      : `A new customer order has been paid and confirmed. Please pack and dispatch the items listed below.`;

  return `
  <div style="background:#FAF8F5;padding:32px 16px;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;color:#141413;">
    <div style="max-width:640px;margin:0 auto;background:#FFFFFF;border:1px solid #E6E1D9;border-radius:12px;overflow:hidden;">
      <div style="background:#141413;color:#FAF8F5;padding:24px 28px;display:flex;justify-content:space-between;align-items:center;">
        <div style="font-size:20px;font-weight:600;letter-spacing:0.08em;text-transform:uppercase;">${escapeHtml(storeName)}</div>
        <div style="font-family:monospace;font-size:13px;color:#D8CFC2;">#${escapeHtml(order.orderNumber)}</div>
      </div>
      <div style="padding:28px;">
        <h1 style="margin:0 0 8px;font-size:22px;font-weight:600;color:#141413;">${heading}</h1>
        <p style="margin:0 0 24px;font-size:14px;line-height:1.6;color:#6B6863;">${intro}</p>

        <div style="background:#FAF8F5;border:1px solid #E6E1D9;border-radius:8px;padding:16px;margin-bottom:24px;font-size:13px;line-height:1.7;">
          <div><strong>Order ID:</strong> <span style="font-family:monospace;">${escapeHtml(order.orderNumber)}</span></div>
          <div><strong>Payment ID:</strong> <span style="font-family:monospace;">${escapeHtml(order.razorpayPaymentId || "Verified")}</span></div>
          <div><strong>Order Date:</strong> ${new Date(order.createdAt).toLocaleString("en-IN", { timeZone: "Asia/Kolkata" })} IST</div>
          <div><strong>Customer:</strong> ${escapeHtml(order.customerName)} (${escapeHtml(order.customerPhone)} · ${escapeHtml(order.customerEmail)})</div>
          <div><strong>Delivery Address:</strong> ${escapeHtml(order.shippingAddress)}, ${escapeHtml(order.city)}, ${escapeHtml(order.state)} - ${escapeHtml(order.pincode)}</div>
        </div>

        <table style="width:100%;border-collapse:collapse;margin-bottom:20px;">
          <thead>
            <tr style="border-bottom:2px solid #141413;text-align:left;font-size:12px;text-transform:uppercase;color:#6B6863;">
              <th style="padding:8px;">Item</th>
              <th style="padding:8px;text-align:center;">Qty</th>
              <th style="padding:8px;text-align:right;">Price</th>
              <th style="padding:8px;text-align:right;">Total</th>
            </tr>
          </thead>
          <tbody>${rowsHtml}</tbody>
        </table>

        <div style="border-top:1px solid #E6E1D9;padding-top:14px;font-size:14px;">
          <div style="display:flex;justify-content:space-between;margin-bottom:6px;color:#6B6863;">
            <span>Subtotal (incl. item prices)</span>
            <span>${formatINR(order.subtotalPaise)}</span>
          </div>
          ${
            order.discountPaise > 0
              ? `<div style="display:flex;justify-content:space-between;margin-bottom:6px;color:#166534;font-weight:600;">
                  <span>Coupon Discount (${escapeHtml(order.couponCode || "APPLIED")})</span>
                  <span>-${formatINR(order.discountPaise)}</span>
                </div>`
              : ""
          }
          <div style="display:flex;justify-content:space-between;margin-bottom:6px;color:#6B6863;">
            <span>Estimated GST Included</span>
            <span>${formatINR(order.gstPaise)}</span>
          </div>
          <div style="display:flex;justify-content:space-between;margin-bottom:10px;color:#6B6863;">
            <span>Shipping</span>
            <span>${order.shippingPaise === 0 ? "FREE" : formatINR(order.shippingPaise)}</span>
          </div>
          <div style="display:flex;justify-content:space-between;font-size:17px;font-weight:700;color:#141413;border-top:1px solid #E6E1D9;padding-top:10px;">
            <span>Total Paid</span>
            <span>${formatINR(order.totalPaise)}</span>
          </div>
        </div>
      </div>
    </div>
  </div>`;
}

async function dispatchSingleEmail(params: {
  orderId: string;
  recipientRole: "CUSTOMER" | "OWNER";
  toEmail: string;
  subject: string;
  htmlBody: string;
}) {
  const apiKey = process.env.RESEND_API_KEY;
  const fromEmail =
    process.env.RESEND_FROM_EMAIL || "Label Anvi <orders@labelanvi.com>";
  let status = "LOGGED_LOCAL";
  let providerId: string | null = null;

  if (apiKey && apiKey.trim().length > 0) {
    try {
      const resend = new Resend(apiKey);
      const { data, error } = await resend.emails.send({
        from: fromEmail,
        to: params.toEmail,
        subject: params.subject,
        html: params.htmlBody,
      });
      if (!error && data?.id) {
        status = "SENT_RESEND";
        providerId = data.id;
      } else if (error) {
        console.error("Resend API error:", error);
      }
    } catch (err) {
      console.error("Resend dispatch failed, logged locally:", err);
    }
  }

  const compactHtml = params.htmlBody.replace(/\s{2,}/g, " ").trim();

  try {
    await prisma.emailLog.create({
      data: {
        orderId: params.orderId,
        recipientRole: params.recipientRole,
        toEmail: params.toEmail,
        subject: params.subject,
        htmlBody: compactHtml,
        status,
        providerId,
      },
    });
  } catch (logErr) {
    console.warn("EmailLog create warning:", logErr);
  }
}

export async function sendOrderConfirmationEmails(order: OrderWithItems) {
  const config = await getStoreConfig();
  const storeName = config.storeName;
  const ownerEmail = config.ownerEmail;

  const customerHtml = buildOrderReceiptHtml(order, "CUSTOMER", config);
  const ownerHtml = buildOrderReceiptHtml(order, "OWNER", config);

  await Promise.all([
    dispatchSingleEmail({
      orderId: order.id,
      recipientRole: "CUSTOMER",
      toEmail: order.customerEmail,
      subject: `${storeName} Order Confirmed #${order.orderNumber}`,
      htmlBody: customerHtml,
    }),
    dispatchSingleEmail({
      orderId: order.id,
      recipientRole: "OWNER",
      toEmail: ownerEmail,
      subject: `New Paid Order #${order.orderNumber} — ${formatINR(order.totalPaise)}`,
      htmlBody: ownerHtml,
    }),
  ]);
}

const STATUS_COPY: Record<
  string,
  { title: string; subtitle: string; badgeBg: string; badgeText: string }
> = {
  PACKED: {
    title: "Your order has been packed",
    subtitle:
      "Our studio team has carefully packed your pieces and they are ready for dispatch.",
    badgeBg: "#FEF3C7",
    badgeText: "#92400E",
  },
  SHIPPED: {
    title: "Your order is on the way",
    subtitle:
      "Your Label Anvi order has been dispatched and is in transit to your delivery address.",
    badgeBg: "#DBEAFE",
    badgeText: "#1E40AF",
  },
  DELIVERED: {
    title: "Your order has been delivered",
    subtitle:
      "Your order has been marked as delivered. We hope you love wearing Label Anvi!",
    badgeBg: "#DCFCE7",
    badgeText: "#166534",
  },
  CANCELLED: {
    title: "Your order has been cancelled",
    subtitle:
      "Your order has been cancelled. If a payment was captured, our team will process your refund as per policy.",
    badgeBg: "#FEE2E2",
    badgeText: "#991B1B",
  },
  PAID: {
    title: "Order status updated",
    subtitle: "Your order status has been updated by our studio team.",
    badgeBg: "#FAF7F0",
    badgeText: "#141413",
  },
};

export async function sendOrderStatusUpdateEmail(order: OrderWithItems) {
  const config = await getStoreConfig();
  const storeName = config.storeName;
  const copy = STATUS_COPY[order.status] || STATUS_COPY.PAID;
  const trackingUrl = buildCourierTrackingUrl(
    order.courierName,
    order.trackingNumber
  );

  const courierHtml =
    order.courierName || order.trackingNumber
      ? `<div style="margin:14px 0;padding:14px;background:#FAF7F0;border:1px solid #C9982E;border-radius:8px;font-size:13px;line-height:1.6;">
           ${order.courierName ? `<div><strong>Delivery Partner:</strong> ${escapeHtml(order.courierName)}</div>` : ""}
           ${order.trackingNumber ? `<div><strong>Tracking / AWB No:</strong> <span style="font-family:monospace;font-weight:700;">${escapeHtml(order.trackingNumber)}</span></div>` : ""}
           ${
             trackingUrl
               ? `<div style="margin-top:10px;"><a href="${trackingUrl}" target="_blank" style="display:inline-block;background:#064424;color:#FAF8F5;text-decoration:none;padding:9px 16px;border-radius:999px;font-size:12px;font-weight:600;">Track via ${escapeHtml(order.courierName)} &rarr;</a></div>`
               : ""
           }
         </div>`
      : "";

  const trackingBlock = order.trackingNote
    ? `<div style="margin:14px 0;padding:12px 14px;background:#FAF7F0;border:1px solid #E6E1D9;border-radius:8px;font-size:13px;">
         <strong>Update Note:</strong> ${escapeHtml(order.trackingNote)}
       </div>`
    : "";

  const htmlBody = `
  <div style="background:#FAF8F5;padding:32px 16px;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;color:#141413;">
    <div style="max-width:600px;margin:0 auto;background:#FFFFFF;border:1px solid #E6E1D9;border-radius:12px;overflow:hidden;">
      <div style="background:#141413;color:#FAF8F5;padding:20px 24px;display:flex;justify-content:space-between;align-items:center;">
        <div style="font-size:18px;font-weight:600;letter-spacing:0.08em;text-transform:uppercase;">${escapeHtml(storeName)}</div>
        <div style="font-family:monospace;font-size:12px;color:#D8CFC2;">#${escapeHtml(order.orderNumber)}</div>
      </div>
      <div style="padding:24px;">
        <span style="display:inline-block;padding:4px 10px;border-radius:999px;font-family:monospace;font-size:11px;font-weight:700;background:${copy.badgeBg};color:${copy.badgeText};">
          ${escapeHtml(order.status)}
        </span>
        <h1 style="margin:12px 0 6px;font-size:20px;font-weight:600;color:#141413;">${copy.title}</h1>
        <p style="margin:0 0 16px;font-size:14px;line-height:1.6;color:#6B6863;">
          Hi ${escapeHtml(order.customerName)}, ${copy.subtitle}
        </p>
        ${courierHtml}
        ${trackingBlock}
        <div style="background:#FAF8F5;border:1px solid #E6E1D9;border-radius:8px;padding:14px;font-size:13px;line-height:1.7;">
          <div><strong>Order ID:</strong> <span style="font-family:monospace;">${escapeHtml(order.orderNumber)}</span></div>
          <div><strong>Order Total:</strong> ${formatINR(order.totalPaise)}</div>
          <div><strong>Delivery Address:</strong> ${escapeHtml(order.shippingAddress)}, ${escapeHtml(order.city)}, ${escapeHtml(order.state)} - ${escapeHtml(order.pincode)}</div>
        </div>
      </div>
    </div>
  </div>`;

  await dispatchSingleEmail({
    orderId: order.id,
    recipientRole: "CUSTOMER",
    toEmail: order.customerEmail,
    subject: `${storeName} Order #${order.orderNumber} — ${order.status}`,
    htmlBody,
  });
}
