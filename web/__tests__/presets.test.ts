import { describe, it, expect } from "vitest";
import { PRESETS, resolvePreset, DEFAULT_PRESET } from "@/lib/providers/presets";

describe("presets", () => {
  it("exposes all six expected presets", () => {
    expect(Object.keys(PRESETS).sort()).toEqual(
      [
        "deep-reasoning",
        "free-best",
        "free-fastest",
        "free-flexible",
        "local",
        "ollabridge",
      ].sort(),
    );
  });

  it("defaults to free-fastest", () => {
    expect(DEFAULT_PRESET).toBe("free-fastest");
  });

  it("free-best pins Llama 3.3 70B and declares fallbacks", () => {
    const r = resolvePreset("free-best");
    expect(r.provider).toBe("hf");
    expect(r.model).toMatch(/Llama-3\.3-70B-Instruct:sambanova$/);
    expect(r.fallbacks?.length ?? 0).toBeGreaterThanOrEqual(3);
    for (const f of r.fallbacks ?? []) {
      expect(f.provider).toBe("hf");
    }
  });

  it("free-fastest is pinned to the fastest route with a shallow fallback", () => {
    const r = resolvePreset("free-fastest");
    expect(r.model).toContain(":sambanova");
    expect(r.fallbacks?.length ?? 0).toBeGreaterThanOrEqual(1);
  });

  it("deep-reasoning routes to DeepSeek", () => {
    const r = resolvePreset("deep-reasoning");
    expect(r.model).toMatch(/DeepSeek/i);
  });

  it("local uses the Ollama provider", () => {
    const r = resolvePreset("local");
    expect(r.provider).toBe("ollama");
  });

  it("ollabridge uses the OllaBridge provider", () => {
    const r = resolvePreset("ollabridge");
    expect(r.provider).toBe("ollabridge");
  });

  it("throws on an unknown preset", () => {
    expect(() => resolvePreset("nope" as any)).toThrow();
  });
});
