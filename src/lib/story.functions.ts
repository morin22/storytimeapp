import { createServerFn } from "@tanstack/react-start";
import { getRequest } from "@tanstack/react-start/server";
import type { ChildProfile, StoryResult } from "@/server/story.server";

type CloudflareRequest = Request & {
  runtime?: {
    cloudflare?: {
      env?: Record<string, string | undefined>;
    };
  };
};

export const createStory = createServerFn({ method: "POST" })
  .validator((p: ChildProfile) => {
    const input = (p && typeof p === "object" ? p : {}) as Partial<ChildProfile>;
    const clip = (s: unknown) => String(s ?? "").slice(0, 200);
    const requestedAge = Number(input.age);
    return {
      name: clip(input.name).trim() || "Friend",
      age: Number.isFinite(requestedAge) && requestedAge >= 2 && requestedAge <= 12 ? requestedAge : 5,
      language: clip(input.language).trim() || "English",
      country: clip(input.country).trim(),
      color: clip(input.color).trim() || "blue",
      animal: clip(input.animal).trim() || "rabbit",
      interests: clip(input.interests).trim() || "painting",
      setting: clip(input.setting).trim() || "forest",
      learningGoal: clip(input.learningGoal).trim() || "kindness",
      moral: clip(input.moral).trim() || "kindness",
    } as ChildProfile;
  })
  .handler(async ({ data }): Promise<StoryResult> => {
    let runtimeEnv: Record<string, string | undefined> | undefined;
    try {
      runtimeEnv = (getRequest() as CloudflareRequest).runtime?.cloudflare?.env;
    } catch {
      // Local fallback below still creates a story if request context is unavailable.
    }
    const processEnv = typeof process === "undefined" ? undefined : process.env;
    const key = processEnv?.["GROQ_API_KEY"]
      || runtimeEnv?.["GROQ_API_KEY"]
      || processEnv?.["OPENAI_API_KEY"]
      || runtimeEnv?.["OPENAI_API_KEY"]
      || "";

    try {
      const { generateStory, buildSafeFallbackStory } = await import("@/server/story.server");
      try {
        return await generateStory(data, key);
      } catch {
        return { ...buildSafeFallbackStory(data), usedFallback: true };
      }
    } catch {
      return {
        title: "A Gentle Garden Story",
        paragraphs: [
          "A little rabbit found a quiet garden and met a friendly bird.",
          "They counted three flowers together and made a small picture for a friend.",
          "The friends shared their picture and felt happy that they had helped.",
          "As the evening sky turned soft, they went home feeling calm and kind.",
        ],
        checks: [{ label: "Safety", score: 100, passed: true, notes: "A gentle fallback story was used." }],
        usedFallback: true,
      };
    }
  });

