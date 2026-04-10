import { NextResponse } from "next/server";
import { isPrivateIp } from "@/lib/geo";
import { getEmergencyNumber, getLanguageForCountry } from "@/lib/i18n";

const GEO_HEADERS = [
  "x-vercel-ip-country",
  "cf-ipcountry",
  "x-nf-country",
  "cloudfront-viewer-country",
  "x-appengine-country",
  "fly-client-ip-country",
  "x-forwarded-country",
] as const;

function pickHeaderCountry(req: Request): string | null {
  for (const header of GEO_HEADERS) {
    const value = req.headers.get(header);
    if (value && value.length >= 2 && value.toUpperCase() !== "XX") {
      return value.toUpperCase().slice(0, 2);
    }
  }
  return null;
}

function extractClientIp(req: Request): string | null {
  const xff = req.headers.get("x-forwarded-for");
  if (xff) {
    const first = xff.split(",")[0]?.trim();
    if (first) return first;
  }
  return req.headers.get("x-real-ip");
}

async function lookupIpapi(ip: string): Promise<string | null> {
  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 1500);
    const response = await fetch(
      `https://ipapi.co/${encodeURIComponent(ip)}/country/`,
      {
        signal: controller.signal,
        headers: { "User-Agent": "MedOS-Geo/1.0" },
      },
    );
    clearTimeout(timeout);
    if (!response.ok) return null;

    const text = (await response.text()).trim().toUpperCase();
    return /^[A-Z]{2}$/.test(text) ? text : null;
  } catch {
    return null;
  }
}

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: Request): Promise<Response> {
  let country = pickHeaderCountry(req);
  let source: "header" | "ipapi" | "default" = country ? "header" : "default";

  if (!country) {
    const ip = extractClientIp(req);
    if (ip && !isPrivateIp(ip)) {
      const lookedUpCountry = await lookupIpapi(ip);
      if (lookedUpCountry) {
        country = lookedUpCountry;
        source = "ipapi";
      }
    }
  }

  const finalCountry = country || "US";

  return NextResponse.json(
    {
      country: finalCountry,
      language: getLanguageForCountry(finalCountry),
      emergencyNumber: getEmergencyNumber(finalCountry),
      source,
    },
    {
      headers: {
        "Cache-Control": "private, max-age=3600",
        "X-Robots-Tag": "noindex",
      },
    },
  );
}
