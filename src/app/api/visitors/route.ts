import { NextRequest, NextResponse } from "next/server";
import { checkRateLimit, getClientIp } from "@/utils/rateLimit";

const NAMESPACE = "cincai-chef";
const KEY = "visitors";

async function fetchCount(increment: boolean): Promise<number | null> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 3500);
  try {
    const action = increment ? "hit" : "get";
    const res = await fetch(`https://abacus.jasoncameron.dev/${action}/${NAMESPACE}/${KEY}`, {
      method: "GET",
      cache: "no-store",
      signal: controller.signal,
    });
    if (!res.ok) return null;
    const data = (await res.json()) as { value?: number };
    return typeof data.value === "number" ? data.value : null;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

export async function GET() {
  const count = await fetchCount(false);
  return NextResponse.json(
    { count },
    { headers: { "Cache-Control": "no-store" } }
  );
}

export async function POST(req: NextRequest) {
  const clientIp = getClientIp(req);
  const rate = checkRateLimit(`visitors:${clientIp}`, 5, 10 * 60_000);
  const count = await fetchCount(rate.allowed);
  return NextResponse.json(
    { count },
    { headers: { "Cache-Control": "no-store" } }
  );
}
