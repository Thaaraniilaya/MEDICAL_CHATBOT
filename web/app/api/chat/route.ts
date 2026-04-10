import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { streamWithProvider } from "@/lib/providers";
import { getCachedFAQResponse } from "@/lib/providers/cached-faq";
import type { ChatRequest } from "@/lib/types";

const RequestSchema = z.object({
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
  messages: z.array(
    z.object({
      role: z.enum(["system", "user", "assistant"]),
      content: z.string(),
    }),
  ),
});

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  try {
    const body = RequestSchema.parse(await request.json()) as ChatRequest;
    const encoder = new TextEncoder();
    const lastUserMessage = [...body.messages]
      .reverse()
      .find((message) => message.role === "user");

    const stream = new ReadableStream<Uint8Array>({
      async start(controller) {
        try {
          for await (const chunk of streamWithProvider(body)) {
            controller.enqueue(
              encoder.encode(`data: ${JSON.stringify({ content: chunk })}\n\n`),
            );
          }
          controller.enqueue(encoder.encode("data: [DONE]\n\n"));
        } catch (error: any) {
          const fallbackResponse = getCachedFAQResponse(
            lastUserMessage?.content || "",
          );
          controller.enqueue(
            encoder.encode(
              `data: ${JSON.stringify({
                content: fallbackResponse,
                fallback: true,
                reason: error?.message || "Failed to generate response",
              })}\n\n`,
            ),
          );
          controller.enqueue(encoder.encode("data: [DONE]\n\n"));
        } finally {
          controller.close();
        }
      },
    });

    return new Response(stream, {
      headers: {
        "Content-Type": "text/event-stream; charset=utf-8",
        "Cache-Control": "no-cache, no-transform",
        Connection: "keep-alive",
      },
    });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json(
        { error: "Invalid chat request", details: error.errors },
        { status: 400 },
      );
    }

    return NextResponse.json(
      { error: "Unable to process chat request" },
      { status: 500 },
    );
  }
}
