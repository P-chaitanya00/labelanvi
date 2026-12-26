import crypto from "crypto";
import { NextResponse } from "next/server";
import Razorpay from "razorpay";
import { prisma } from "@/lib/prisma";
import { CheckoutSchema } from "@/lib/validation";
import { generateOrderNumber } from "@/lib/format";
import { getStoreConfig } from "@/lib/store-config";
import { getAuthenticatedCustomer } from "@/lib/customer-auth";
import { ensureOrderColumns } from "@/lib/ensure-order-columns";
import { parseOrderItems, type OrderLineItem } from "@/lib/order-items";

export async function POST(req: Request) {
  try {
    await ensureOrderColumns();
    const body = await req.json();
    const parsed = CheckoutSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid checkout input" },
        { status: 400 }
      );
    }

    const input = parsed.data;

    // Idempotency: return existing order if the client retries the exact checkout request
    const existingOrder = await prisma.order.findUnique({
      where: { idempotencyKey: input.idempotencyKey },
    });

    if (existingOrder) {
      return NextResponse.json({
        order: { ...existingOrder, items: parseOrderItems(existingOrder.itemsJson) },
        mode:
          process.env.RAZORPAY_KEY_ID && process.env.RAZORPAY_KEY_SECRET
            ? "RAZORPAY"
            : "SIMULATED_TEST",
        razorpayKeyId: process.env.RAZORPAY_KEY_ID || null,
      });
    }

    // Fetch all requested products from DB — never trust prices from the client
    const productIds = input.items.map((i) => i.productId);
    const dbProducts = await prisma.product.findMany({
      where: { id: { in: productIds }, isActive: true },
    });
    const productMap = new Map(dbProducts.map((p) => [p.id, p]));

    let subtotalPaise = 0;
    let gstPaise = 0;

    const orderItemsData: OrderLineItem[] = [];

    for (const reqItem of input.items) {
      const prod = productMap.get(reqItem.productId);
      if (!prod) {
        return NextResponse.json(
          { error: "One or more items in your cart are no longer available." },
          { status: 400 }
        );
      }
      if (prod.stock < reqItem.quantity) {
        return NextResponse.json(
          {
            error: `Only ${prod.stock} unit(s) left for ${prod.name} (${prod.itemCode}).`,
          },
          { status: 409 }
        );
      }

      const extraPantPaise =
        reqItem.includePant && prod.pantAvailable && prod.pantPricePaise > 0
          ? prod.pantPricePaise
          : 0;
      const unitPricePaise = prod.pricePaise + extraPantPaise;
      const lineTotalPaise = unitPricePaise * reqItem.quantity;
      // Extract inclusive GST component for transparent tax breakdown
      const lineGstPaise = Math.round(
        lineTotalPaise - lineTotalPaise / (1 + prod.gstRate / 100)
      );

      subtotalPaise += lineTotalPaise;
      gstPaise += lineGstPaise;

      orderItemsData.push({
        id: crypto.randomUUID(),
        productId: prod.id,
        itemCode: prod.itemCode,
        productName: extraPantPaise > 0 ? `${prod.name} (+ Pant)` : prod.name,
        unitPricePaise,
        gstRate: prod.gstRate,
        quantity: reqItem.quantity,
        lineTotalPaise,
      });
    }

    const storeConfig = await getStoreConfig();
    const shippingPaise =
      subtotalPaise >= storeConfig.freeShippingPaise
        ? 0
        : storeConfig.standardShippingPaise;
    const totalPaise = subtotalPaise + shippingPaise;
    const orderNumber = generateOrderNumber();

    const hasRazorpay =
      Boolean(process.env.RAZORPAY_KEY_ID) &&
      Boolean(process.env.RAZORPAY_KEY_SECRET);

    let razorpayOrderId: string | null = null;

    if (hasRazorpay) {
      const razorpay = new Razorpay({
        key_id: process.env.RAZORPAY_KEY_ID!,
        key_secret: process.env.RAZORPAY_KEY_SECRET!,
      });
      const rpOrder = await razorpay.orders.create({
        amount: totalPaise,
        currency: "INR",
        receipt: orderNumber,
        notes: {
          orderNumber,
          customerEmail: input.customerEmail,
        },
      });
      razorpayOrderId = rpOrder.id;
    }

    // Ensure every customer (including repeated or guest customers) has one single CustomerUser ID
    const normalizedEmail = input.customerEmail.toLowerCase();
    const sessionCustomer = await getAuthenticatedCustomer();
    let linkedCustomerId: string | null = sessionCustomer?.id ?? null;

    if (!linkedCustomerId) {
      const existingByPhone = await prisma.customerUser.findUnique({
        where: { phone: input.customerPhone },
        select: { id: true },
      });
      if (existingByPhone) {
        linkedCustomerId = existingByPhone.id;
      } else {
        const existingByEmail = await prisma.customerUser.findUnique({
          where: { email: normalizedEmail },
          select: { id: true },
        });
        if (existingByEmail) {
          linkedCustomerId = existingByEmail.id;
        } else {
          const createdCustomer = await prisma.customerUser.create({
            data: {
              name: input.customerName,
              phone: input.customerPhone,
              email: normalizedEmail,
            },
            select: { id: true },
          });
          linkedCustomerId = createdCustomer.id;
        }
      }
    }

    const order = await prisma.order.create({
      data: {
        orderNumber,
        status: "PENDING",
        paymentMethod: hasRazorpay ? "RAZORPAY" : "SIMULATED_TEST",
        razorpayOrderId,
        idempotencyKey: input.idempotencyKey,
        customerId: linkedCustomerId,
        customerName: input.customerName,
        customerEmail: normalizedEmail,
        customerPhone: input.customerPhone,
        shippingAddress: input.shippingAddress,
        city: input.city,
        state: input.state,
        pincode: input.pincode,
        subtotalPaise,
        gstPaise,
        shippingPaise,
        totalPaise,
        itemsJson: JSON.stringify(orderItemsData),
      },
    });

    return NextResponse.json(
      {
        order: { ...order, items: orderItemsData },
        mode: hasRazorpay ? "RAZORPAY" : "SIMULATED_TEST",
        razorpayKeyId: process.env.RAZORPAY_KEY_ID || null,
      },
      { status: 201 }
    );
  } catch (err) {
    console.error("Checkout error:", err);
    return NextResponse.json(
      { error: "Unable to create order. Please try again." },
      { status: 500 }
    );
  }
}
