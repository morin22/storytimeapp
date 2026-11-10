import { createServerFn } from "@tanstack/react-start";
import type { ChildProfile, StoryResult } from "@/server/story.server";

export const createStory = createServerFn({ method: "POST" })
  .validator((p: ChildProfile) => {
    if (!p?.name?.trim()) throw new Error("Name is required");
    const age = Number(p.age);
    if (!(age >= 2 && age <= 12)) throw new Error("Age must be 2–12");
    const clip = (s: unknown) => String(s ?? "").slice(0, 200);
    return {
      name: clip(p.name),
      age,
      language: clip(p.language),
      country: clip(p.country),
      color: clip(p.color),
      animal: clip(p.animal),
      interests: clip(p.interests),
      setting: clip(p.setting),
      learningGoal: clip(p.learningGoal),
      moral: clip(p.moral),
    } as ChildProfile;
  })
  .handler(async ({ data }): Promise<StoryResult> => {
    // Keep OPENAI_API_KEY as a temporary alias so existing local setups keep working.
    const key = process.env["GROQ_API_KEY"] || process.env["OPENAI_API_KEY"] || "";
    const { generateStory } = await import("@/server/story.server");
    return generateStory(data, key);
  });

