import crypto from "crypto";
import { cookies } from "next/headers";

export const CUSTOMER_COOKIE_NAME = "anvi_customer_session";
const SESSION_TTL_MS = 1000 * 60 * 60 * 24 * 30; // 30 days

export interface CustomerSession {
  id: string;
  name: string;
  phone: string;
  email: string;
}

function getSecret(): string {
  return (
    process.env.SESSION_SECRET ||
    "anvi-local-dev-hmac-secret-change-in-prod-32chars"
  );
}

export function hashOtp(otp: string, phone: string): string {
  return crypto
    .createHmac("sha256", getSecret())
    .update(`${phone}:${otp}`)
    .digest("hex");
}

function signPayload(payloadB64: string): string {
  return crypto
    .createHmac("sha256", getSecret())
    .update(payloadB64)
    .digest("base64url");
}

export function createCustomerSessionToken(user: CustomerSession): string {
  const payload = JSON.stringify({
    ...user,
    exp: Date.now() + SESSION_TTL_MS,
  });
  const payloadB64 = Buffer.from(payload, "utf8").toString("base64url");
  const sig = signPayload(payloadB64);
  return `${payloadB64}.${sig}`;
}

export function verifyCustomerSessionToken(
  token: string | undefined
): CustomerSession | null {
  if (!token || !token.includes(".")) return null;
  const [payloadB64, sig] = token.split(".");
  if (!payloadB64 || !sig) return null;

  const expectedSig = signPayload(payloadB64);
  const sigBuf = Buffer.from(sig);
  const expectedBuf = Buffer.from(expectedSig);

  if (sigBuf.length !== expectedBuf.length) return null;
  if (!crypto.timingSafeEqual(sigBuf, expectedBuf)) return null;

  try {
    const parsed = JSON.parse(
      Buffer.from(payloadB64, "base64url").toString("utf8")
    ) as CustomerSession & { exp?: number };

    if (
      !parsed.id ||
      !parsed.phone ||
      !parsed.email ||
      typeof parsed.exp !== "number" ||
      parsed.exp <= Date.now()
    ) {
      return null;
    }

    return {
      id: parsed.id,
      name: parsed.name,
      phone: parsed.phone,
      email: parsed.email,
    };
  } catch {
    return null;
  }
}

export async function getAuthenticatedCustomer(): Promise<CustomerSession | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get(CUSTOMER_COOKIE_NAME)?.value;
  return verifyCustomerSessionToken(token);
}
