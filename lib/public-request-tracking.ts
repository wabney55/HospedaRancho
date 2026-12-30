import { createHmac, timingSafeEqual } from "node:crypto";

function trackingSecret() {
  const secret = process.env.AUTH_SECRET || process.env.NEXTAUTH_SECRET || process.env.DATABASE_URL || process.env.DIRECT_URL;
  if (!secret) throw new Error("PUBLIC_REQUEST_TRACKING_SECRET_MISSING");
  return secret;
}

export function createTrackingToken(bookingId: string) {
  return createHmac("sha256", trackingSecret())
    .update(`rancho-public-request-v1:${bookingId}`)
    .digest("hex");
}

export function verifyTrackingToken(bookingId: string, token: string) {
  if (!/^[a-f0-9]{64}$/i.test(token)) return false;
  const expected = Buffer.from(createTrackingToken(bookingId), "hex");
  const actual = Buffer.from(token, "hex");
  return actual.length === expected.length && timingSafeEqual(actual, expected);
}
