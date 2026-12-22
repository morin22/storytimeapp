import { QueryClient } from "@tanstack/react-query";
import { createRouter, rootRouteId } from "@tanstack/react-router";
import { describe, expect, it, vi } from "vitest";

import { buildDemoStory, buildPrompt, generateStory, keywordSafety, learningGoalCheck, personalizationCheck } from "@/server/story.server";
import { routeTree } from "@/routeTree.gen";

// Match routes without running loaders or rendering: loaders may need a server or
// network the test run lacks, and jsdom never loads the stylesheets React waits on.
describe("App routing", () => {
  it("matches a page for / instead of falling back to not found", () => {
    const router = createRouter({
      routeTree,
      context: { queryClient: new QueryClient() },
    });

    const matches = router.matchRoutes("/");

    expect(matches.at(-1)?.routeId).not.toBe(rootRouteId);
  });

  it("uses child-profile inputs as indirect guidance instead of literal plot facts", () => {
    const prompt = buildPrompt({
      name: "Ahmed",
      age: 6,
      language: "English",
      country: "Egypt",
      color: "blue",
      animal: "fox",
      interests: "building, animals",
      setting: "forest",
      learningGoal: "brushing teeth",
      moral: "sharing",
    });

    expect(prompt.system).toContain("Treat each profile field as a separate requirement");
    expect(prompt.system).toContain("Favorite color: include it as a clear, natural detail");
    expect(prompt.system).toContain("Learning goal: show the character learning or practicing it through action");
    expect(prompt.system).toContain("For counting/numbers, include a concrete task");
    expect(prompt.system).toContain("The child is the listener, not a character in the story");
    expect(prompt.user).toContain("The main character is the fictional character");
    expect(prompt.system).not.toContain("Ahmed");
    expect(prompt.user).not.toContain("Ahmed");
    expect(prompt.system).toContain("when a country or region is provided");
    expect(prompt.user).toContain("The story should feel fresh and different from previous versions");
    expect(prompt.user).toContain("If a setting is listed, the story must happen there");
    expect(prompt.user).toContain("Egypt");
  });

  it("uses German as the active story language instead of defaulting to English", () => {
    const prompt = buildPrompt({
      name: "Lina",
      age: 6,
      language: "German",
      color: "red",
      animal: "rabbit",
      interests: "painting",
      setting: "farm",
      learningGoal: "brushing teeth",
      moral: "honesty",
    });

    expect(prompt.system).toContain("Write the entire story in German");
    expect(prompt.user).toContain("German");
  });

  it("creates a German demo story when the selected language is German", () => {
    const result = buildDemoStory(
      {
        name: "Lina",
        age: 6,
        language: "German",
        color: "red",
        animal: "rabbit",
        interests: "painting",
        setting: "farm",
        learningGoal: "brushing teeth",
        moral: "honesty",
      },
    );

    expect(result.paragraphs.join(" ")).toMatch(/[äöüß]/i);
    expect(result.title).toBeTruthy();
  });

  it("uses a safe fallback story when Groq is not configured", async () => {
    const result = await generateStory(
      {
        name: "Ahmed",
        age: 6,
        language: "English",
        color: "blue",
        animal: "fox",
        interests: "building, animals",
        setting: "forest",
        learningGoal: "brushing teeth",
        moral: "sharing",
      },
      "",
    );

    expect(result.usedFallback).toBe(true);
    expect(result.title).toBeTruthy();
    expect(result.paragraphs.length).toBeGreaterThan(0);
  });

  it("sends personalized prompts to Groq without the child's real name", async () => {
    const fetchMock = vi.fn(async (url: string | URL | Request, init?: RequestInit) => {
      expect(String(url)).toBe("https://api.groq.com/openai/v1/chat/completions");
      const body = JSON.parse(String(init?.body)) as { response_format: { json_schema: { name: string } } };
      const output = body.response_format.json_schema.name === "story"
        ? { title: "CHILD_NAME_TOKEN and the Garden", paragraphs: ["CHILD_NAME_TOKEN counted seeds and shared them with a friend."] }
        : { age: { score: 95, notes: "Simple words." }, alignment: { score: 95, notes: "The goal is shown." }, safety: { score: 100, notes: "Safe." } };
      return new Response(JSON.stringify({ choices: [{ message: { content: JSON.stringify(output) } }] }), { status: 200 });
    });
    vi.stubGlobal("fetch", fetchMock);
    try {
      const result = await generateStory({ name: "Maureen", age: 5, language: "English", country: "Egypt", color: "blue", animal: "fox", interests: "animals", setting: "farm", learningGoal: "Counting numbers", moral: "sharing" }, "sk-test-key");
      expect(JSON.stringify(fetchMock.mock.calls)).not.toContain("Maureen");
      expect(JSON.parse(String(fetchMock.mock.calls[0]?.[1]?.body)).model).toBe("openai/gpt-oss-20b");
      expect(result.paragraphs.join(" ")).toContain("counted seeds");
      expect(result.paragraphs.join(" ")).not.toContain("Maureen");
      expect(result.paragraphs.join(" ")).not.toContain("CHILD_NAME_TOKEN");
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it("retries Groq JSON generation in JSON-object mode after a failed-generation response", async () => {
    let attempts = 0;
    const fetchMock = vi.fn(async (_url: string | URL | Request, init?: RequestInit) => {
      attempts += 1;
      const body = JSON.parse(String(init?.body)) as {
        response_format: { type: string; json_schema?: { name: string } };
        messages: { content: string }[];
      };
      if (attempts === 1) {
        return new Response(JSON.stringify({
          error: {
            message: "Failed to generate JSON. Please adjust your prompt.",
            failed_generation: { reason: "generation did not match schema" },
          },
        }), { status: 400 });
      }
      const isJudge = body.messages[1]?.content.includes("STORY:") ?? false;
      const output = isJudge
        ? { age: { score: 95, notes: "Simple words." }, alignment: { score: 95, notes: "The goal is shown." }, safety: { score: 100, notes: "Safe." } }
        : { title: "A Garden Discovery", paragraphs: ["Nora counted seeds and shared them with a friend."] };
      return new Response(JSON.stringify({ choices: [{ message: { content: JSON.stringify(output) } }] }), { status: 200 });
    });
    vi.stubGlobal("fetch", fetchMock);
    try {
      const result = await generateStory({ name: "Maureen", age: 5, language: "English", color: "blue", animal: "fox", interests: "animals", setting: "farm", learningGoal: "Counting numbers", moral: "sharing" }, "sk-test-key");
      expect(fetchMock).toHaveBeenCalledTimes(3);
      expect(JSON.parse(String(fetchMock.mock.calls[1]?.[1]?.body)).response_format.type).toBe("json_object");
      expect(result.title).toBe("A Garden Discovery");
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it("retries in JSON-object mode when Groq returns an empty completion", async () => {
    let attempts = 0;
    const fetchMock = vi.fn(async (_url: string | URL | Request, init?: RequestInit) => {
      attempts += 1;
      const body = JSON.parse(String(init?.body)) as {
        response_format?: { type: string };
        messages: { content: string }[];
      };
      if (attempts === 1) {
        return new Response(JSON.stringify({ choices: [{ finish_reason: "length", message: { content: null } }] }), { status: 200 });
      }
      if (body.messages[1]?.content.includes("STORY:")) {
        return new Response(JSON.stringify({ choices: [{ message: { content: JSON.stringify({ age: { score: 95, notes: "Simple words." }, alignment: { score: 95, notes: "The goal is shown." }, safety: { score: 100, notes: "Safe." } }) } }] }), { status: 200 });
      }
      const story = { title: "A Garden Discovery", paragraphs: ["Nora counted seeds and shared them with a friend."] };
      expect(body.response_format?.type).toBe("json_object");
      return new Response(JSON.stringify({ choices: [{ message: { content: JSON.stringify(story) } }] }), { status: 200 });
    });
    vi.stubGlobal("fetch", fetchMock);
    try {
      const result = await generateStory({ name: "Maureen", age: 5, language: "English", color: "blue", animal: "fox", interests: "animals", setting: "farm", learningGoal: "Counting numbers", moral: "sharing" }, "sk-test-key");
      expect(result.title).toBe("A Garden Discovery");
      expect(fetchMock).toHaveBeenCalledTimes(3);
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it("waits for Groq's rate-limit reset and retries once", async () => {
    let attempts = 0;
    const fetchMock = vi.fn(async (_url: string | URL | Request, init?: RequestInit) => {
      attempts += 1;
      const body = JSON.parse(String(init?.body)) as { messages: { content: string }[] };
      if (attempts === 1) {
        return new Response(JSON.stringify({ error: { message: "Rate limit reached. Try again in 0s." } }), {
          status: 429,
          headers: { "retry-after": "0" },
        });
      }
      const isJudge = body.messages[1]?.content.includes("STORY:") ?? false;
      const output = isJudge
        ? { age: { score: 95, notes: "Simple words." }, alignment: { score: 95, notes: "The goal is shown." }, safety: { score: 100, notes: "Safe." } }
        : { title: "A Garden Discovery", paragraphs: ["Nora counted seeds and shared them with a friend."] };
      return new Response(JSON.stringify({ choices: [{ message: { content: JSON.stringify(output) } }] }), { status: 200 });
    });
    vi.stubGlobal("fetch", fetchMock);
    try {
      const result = await generateStory({ name: "Maureen", age: 5, language: "English", color: "blue", animal: "fox", interests: "animals", setting: "farm", learningGoal: "Counting numbers", moral: "sharing" }, "sk-test-key");
      expect(result.title).toBe("A Garden Discovery");
      expect(fetchMock).toHaveBeenCalledTimes(3);
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it("filters unsafe keywords across the app's supported languages", () => {
    expect(keywordSafety("The child found a gun.")).toContain("gun");
    expect(keywordSafety("Das Kind sah eine Waffe.")).toContain("waffe");
    expect(keywordSafety("وجد الطفل سلاحًا.")).toContain("سلاح");
    expect(keywordSafety("El niño vio un arma.")).toContain("arma");
    expect(keywordSafety("L’enfant voit une arme.")).toContain("arme");
    expect(keywordSafety("Çocuk bir silah gördü.")).toContain("silah");
  });

  it("does not flag the common German article 'die' as unsafe", () => {
    expect(keywordSafety("Die Katze findet die drei Blumen.")).not.toContain("die");
  });

  it("requires counting to be useful in the plot, not just named", () => {
    const profile = { name: "Maureen", age: 5, language: "English", color: "blue", animal: "fox", interests: "animals", setting: "farm", learningGoal: "Counting numbers", moral: "sharing" };
    const weak = learningGoalCheck(profile, "The fox liked numbers and went to the farm.");
    const strong = learningGoalCheck(profile, "They counted five apples, one by one, so each friend got one. Counting helped them share fairly.");
    expect(weak.passed).toBe(false);
    expect(strong.passed).toBe(true);
  });

  it("passes personalization when the story uses a fictional protagonist instead of the listener's name", () => {
    const profile = { name: "Maureen", age: 5, language: "English", color: "blue", animal: "fox", interests: "animals", setting: "farm", learningGoal: "Counting numbers", moral: "sharing" };
    const check = personalizationCheck(profile, "Nora and a blue fox explored the farm. Nora loved animals and counted apples to share them fairly.");
    expect(check.passed).toBe(true);
  });

  it("checks counting examples in the selected story language", () => {
    const german = { name: "Lina", age: 6, language: "German", color: "rot", animal: "Hase", interests: "Malen", setting: "Bauernhof", learningGoal: "Counting numbers", moral: "sharing" };
    expect(learningGoalCheck(german, "Sie zählten drei Blumen, damit jeder Freund eine bekommt.").passed).toBe(true);
  });

  it("creates distinct stories for different age, language, interest, and learning profiles", async () => {
    const young = buildDemoStory({ name: "Maureen", age: 5, language: "English", color: "blue", animal: "fox", interests: "animals", setting: "farm", learningGoal: "Counting numbers", moral: "sharing" });
    const older = buildDemoStory({ name: "Sam", age: 8, language: "German", color: "red", animal: "rabbit", interests: "painting", setting: "castle", learningGoal: "Kindness", moral: "kindness" });
    expect(young.paragraphs.join(" ")).toContain("Counting helped");
    expect(older.paragraphs.join(" ")).toContain("freundlicher");
  });

  it("varies consecutive local demo stories for the same child profile", () => {
    const profile = { name: "Maureen", age: 5, language: "English", color: "blue", animal: "fox", interests: "animals", setting: "farm", learningGoal: "Counting numbers", moral: "sharing" };
    const first = buildDemoStory(profile);
    const second = buildDemoStory(profile);
    expect(second.paragraphs.join(" ")).not.toBe(first.paragraphs.join(" "));
  });
});
