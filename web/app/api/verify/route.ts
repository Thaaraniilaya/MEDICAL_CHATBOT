import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { verifyConnection } from "@/lib/providers";
import type { ChatRequest } from "@/lib/types";

const VerifySchema = z.object({
  preset: z.string().optional(),
  provider: z.string().optional(),
  model: z.string().optional(),
  apiKey: z.string().optional(),
  userHfToken: z.string().optional(),
  context: z
    .object({
      country: z.string(),
      language: z.string(),
      emergencyNumber: z.string(),
      units: z.enum(["metric", "imperial"]).optional(),
    })
    .optional(),
});

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  try {
    const body = VerifySchema.parse(await request.json());
    const result = await verifyConnection({
      ...(body as Omit<ChatRequest, "messages">),
      messages: [{ role: "user", content: "Hello" }],
    });
    return NextResponse.json(result);
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json(
        { success: false, error: "Invalid verification request", details: error.errors },
        { status: 400 },
      );
    }

    return NextResponse.json(
      { success: false, error: "Verification failed" },
      { status: 500 },
    );
  }
}
