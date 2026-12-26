import { Resend } from "resend";
import { prisma } from "./prisma";
import { escapeHtml, formatINR } from "./format";
import { getStoreConfig } from "./store-config";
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
