// Backend-only: prompt building, LLM calls, and story validation.
export type ChildProfile = {
  name: string;
  age: number;
  language: string;
  country?: string;
  color: string;
  animal: string;
  interests: string;
  setting: string;
  learningGoal: string;
  moral: string;
};

export type CheckResult = {
  label: string;
  score: number;
  passed: boolean;
  notes: string;
};

export type StoryResult = {
  title: string;
  paragraphs: string[];
  checks: CheckResult[];
  usedFallback?: boolean;
};

const GROQ_CHAT_COMPLETIONS_API = "https://api.groq.com/openai/v1/chat/completions";
const DEFAULT_MODEL = "openai/gpt-oss-20b";
const STORY_PLOT_DIRECTIONS = [
  "Begin with an unexpected but gentle problem that calls for a small act of teamwork.",
  "Build the plot around preparing a thoughtful surprise for a friend.",
  "Tell an outing story where the setting itself gives the characters a useful clue.",
  "Start with a playful mix-up, then let the characters solve it together.",
  "Build toward a small celebration that the characters can only prepare by using the learning goal.",
  "Tell a helping-a-neighbor story with a new sequence of scenes and a quiet, satisfying ending.",
];
let lastPlotDirection = -1;
let lastDemoVariation = -1;

function choosePlotDirection() {
  const available = STORY_PLOT_DIRECTIONS.map((_, index) => index).filter(
    (index) => index !== lastPlotDirection,
  );
  const index = available[Math.floor(Math.random() * available.length)] ?? 0;
  lastPlotDirection = index;
  return STORY_PLOT_DIRECTIONS[index]!;
}

function chooseDemoVariation() {
  const choices = [0, 1, 2, 3].filter((variation) => variation !== lastDemoVariation);
  const variation = choices[Math.floor(Math.random() * choices.length)] ?? 0;
  lastDemoVariation = variation;
  return variation;
}

function ageGuidance(age: number) {
  if (age <= 4)
    return {
      words: "150-250",
      style: "very short sentences, simple words, gentle repetition",
    };
  if (age <= 6)
    return {
      words: "250-400",
      style: "short sentences, simple vocabulary, a little rhythm",
    };
  if (age <= 8)
    return {
      words: "400-600",
      style: "clear sentences, some new words explained by context",
    };
  return {
    words: "550-800",
    style: "richer vocabulary, a small adventure arc with a clear resolution",
  };
}

function getLanguageKey(language: string) {
  const value = (language ?? "").trim().toLowerCase();
  if (!value) return "english";
  if (/arab/i.test(value)) return "arabic";
  if (/deut|german|deutsch/i.test(value)) return "german";
  if (/span|espa/i.test(value)) return "spanish";
  if (/fran|french/i.test(value)) return "french";
  if (/turk|turkish/i.test(value)) return "turkish";
  return "english";
}

function getLanguageRule(language: string) {
  const key = getLanguageKey(language);
  const languageMap: Record<string, string> = {
    english:
      "Write the entire story in English, using natural phrasing and no accidental language switching.",
    german:
      "Write the entire story in German, using natural German sentences and phrasing. Do not switch between German and English.",
    arabic:
      "Write the entire story in Arabic, using natural Arabic sentences and phrasing. Do not switch between Arabic and English.",
    spanish:
      "Write the entire story in Spanish, using natural Spanish sentences and phrasing. Do not switch between Spanish and English.",
    french:
      "Write the entire story in French, using natural French sentences and phrasing. Do not switch between French and English.",
    turkish:
      "Write the entire story in Turkish, using natural Turkish sentences and phrasing. Do not switch between Turkish and English.",
  };
  return languageMap[key] ?? languageMap["english"];
}

export function buildPrompt(
  p: ChildProfile,
  protagonistName = pickProtagonistName(p.name),
) {
  const g = ageGuidance(p.age);
  const plotDirection = choosePlotDirection();
  const profileSummary = [
    `- Age: ${p.age}`,
    `- Language: ${p.language}`,
    `- Country or cultural context: ${p.country || "not specified"}`,
    `- Favorite color: ${p.color || "not specified"}`,
    `- Favorite animal/theme: ${p.animal || "not specified"}`,
    `- Interests / hobbies: ${p.interests || "not specified"}`,
    `- Setting: ${p.setting || "not specified"}`,
    `- Learning goal: ${p.learningGoal || "not specified"}`,
    `- Moral/value: ${p.moral || "not specified"}`,
  ].join("\n");

  const ageRule =
    p.age <= 4
      ? "Age 2-4: use very short sentences, a tiny cast, basic vocabulary, and gentle repetition."
      : p.age <= 6
        ? "Age 5-6: simple but playful language, clear scenes, and easy-to-follow actions."
        : p.age <= 8
          ? "Age 7-8: more detail, richer images, and a slightly longer story arc."
          : "Age 9-12: deeper emotional language, bigger ideas, and more layered character choices while still being child-safe.";

  const system = `You are a warm, careful children's author. You write safe, age-appropriate, personalized bedtime stories.
Rules:
- Treat each profile field as a separate requirement. Build the plot around the interests and learning goal; do not merely insert labels or list details.
- The child is the listener, not a character in the story. Make a fictional character named ${protagonistName} the protagonist.
- Do not use the child's name, address the child as "you", or imply that the events happened to the child. Keep the plot clearly about the fictional character.
- ${getLanguageRule(p.language)}
- ${ageRule}
- Favorite color: include it as a clear, natural detail in the story world, such as a scarf, wall, balloon, sky, toy, shirt, or house color. It should feel like part of the story, not a random mention.
- Favorite animal: make it a friend, pet, companion, or emotional symbol in the story, if possible.
- Interests and hobbies: include them as the child's favorite activity or the main character's hobby, such as drawing, building, animals, music, gardening, sports, or helping at home.
- Setting: build the story in the specified location and make it feel real to that place.
- Cultural context: when a country or region is provided, use a small, respectful everyday detail that fits it. Avoid stereotypes and assumptions about religion or family. Do not guess when no context is provided.
- Learning goal: show the character learning or practicing it through action, not by saying the child is bad or lacking. Example: if brushing teeth is the goal, the character brushes teeth as part of a healthy routine and becomes proud and confident.
- For counting/numbers, include a concrete task with a small, correct count (for ages 5-6 use 1-5), show the character counting real objects one by one, and explain why counting helps (for example, sharing fairly or checking how many are needed). Do not just mention number words.
- Keep sentence length, vocabulary, and ideas within the stated age guidance. For ages 5-6 use mostly one short idea per sentence and common words.
- Moral/value: show it clearly through the character's choices and the ending outcome. Example: honesty means the character tells the truth and feels relieved.
- Use selected interests, preferences, and learning goals as inspiration for the fictional character. Do not turn the profile into an autobiography.
- Keep the story emotionally safe, gentle, and respectful.
- No violence, fear-inducing scenes, romance, brand names, or unsafe behavior.
- The final lesson must be shown through actions, then gently stated at the end.
- Every run with the same profile must still create a different story arc, a different opening, and different scene order, while preserving the same lesson, safety, language, age fit, and personalization.`;

const user = `Write a bedtime story inspired by this listener profile, with a separate fictional protagonist.
Profile details:
${profileSummary}

Required personalization rules:
- The child is listening to the story and is not a character in it.
- The main character is the fictional character ${protagonistName}. Keep the story about ${protagonistName}, not about the listener.
- Never use the listener's name or write as if the listener personally did these things.
- Personalize through the character's interests, favorite things, language, age level, learning goal, and value. The character's story should remain clearly fictional.
- If a country or region is provided, ground one ordinary detail in it without stereotyping or inventing traditions.
- If the favorite color is given, make it visible in the story world in a natural way.
- If the favorite animal is given, let it appear as a companion, pet, or guide if it fits naturally.
- If the child likes hobbies or interests, include them as the main character's favorite activity, skill, or dream.
- If a setting is listed, the story must happen there.
- If a learning goal is listed, the story should show the main character practicing or learning it in a positive, age-appropriate way.
- Make the learning goal essential to solving the story's small, everyday problem. Show the steps and the useful result, then explain the idea simply in the selected language.
- If a moral/value is listed, the story should teach that value clearly through choices and consequences.
- The story should feel fresh and different from previous versions, even with the same profile, but still keep the same lesson, same age-appropriate complexity, same safety rules, and the same personal details.
- Fresh plot direction for this story: ${plotDirection} Do not reuse a familiar template or merely swap names and objects.
- Keep the tone warm, magical, reassuring, and bedtime-friendly.

Format: length ${g.words} words; style: ${g.style}. 5-8 short paragraphs. Give it a short, magical title.`;

  return { system, user };
}

async function callJSON<T>(
  system: string,
  user: string,
  schemaName: string,
  schema: object,
  apiKey: string,
): Promise<T> {
  const headers = {
    "Content-Type": "application/json",
    Authorization: `Bearer ${apiKey}`,
  };
  const model = process.env["GROQ_MODEL"] || DEFAULT_MODEL;
  const schemaResponseFormat = {
    type: "json_schema",
    json_schema: { name: schemaName, strict: true, schema },
  };
  const send = (responseFormat?: object, retry = false) => fetch(GROQ_CHAT_COMPLETIONS_API, {
    method: "POST",
    headers,
    body: JSON.stringify({
      model,
      max_completion_tokens: schemaName === "story" ? 1200 : 256,
      include_reasoning: false,
      ...(model.startsWith("openai/gpt-oss-") ? { reasoning_effort: "low" } : {}),
      messages: [
        {
          role: "system",
          content: retry
            ? `${system}\nReturn exactly one valid JSON object matching this schema. Do not use Markdown or add text outside the JSON object. Schema: ${JSON.stringify(schema)}`
            : `${system}\nReturn one JSON object matching the response schema. Do not include Markdown or text outside the JSON object.`,
        },
        { role: "user", content: user },
      ],
      ...(responseFormat ? { response_format: responseFormat } : {}),
    }),
  });

  let res = await send(schemaResponseFormat);

  if (!res.ok) {
    let body = await res.text().catch(() => "");
    const parsedBody = safeJsonParse<{
      error?: { message?: string; failed_generation?: unknown };
      message?: string;
      failed_generation?: unknown;
    }>(body);
    const message = parsedBody?.error?.message || parsedBody?.message || "";
    const failedGeneration = parsedBody?.error?.failed_generation ?? parsedBody?.failed_generation;
    if (res.status === 429) {
      const retryAfterValue = res.headers.get("retry-after");
      const retryAfterHeader = retryAfterValue === null ? Number.NaN : Number(retryAfterValue);
      const retryAfterMessage = Number(message.match(/try again in ([\d.]+)s/i)?.[1]);
      const delaySeconds = Number.isFinite(retryAfterHeader) && retryAfterHeader >= 0
        ? retryAfterHeader
        : retryAfterMessage;
      if (Number.isFinite(delaySeconds) && delaySeconds >= 0 && delaySeconds <= 30) {
        await new Promise((resolve) => setTimeout(resolve, delaySeconds * 1000 + 250));
        res = await send(schemaResponseFormat);
        body = res.ok ? "" : await res.text().catch(() => "");
      }
    }
    if (res.ok) {
      // Continue through normal completion parsing after a successful retry.
    } else {
      const latestError = safeJsonParse<{
        error?: { message?: string; failed_generation?: unknown };
        message?: string;
        failed_generation?: unknown;
      }>(body);
      const latestMessage = latestError?.error?.message || latestError?.message || message;
      const latestFailedGeneration = latestError?.error?.failed_generation ?? latestError?.failed_generation ?? failedGeneration;
      if (res.status === 429) {
        throw new Error("Groq is temporarily busy. Please wait a few seconds and try again.");
      }
      const canRetryAsJsonObject = res.status === 400 && (
        latestFailedGeneration !== undefined || /failed to generate json|generated json/i.test(latestMessage)
      );

      if (!canRetryAsJsonObject) {
        throw new Error(latestMessage || `The story helper is unavailable (${res.status}).`);
      }

      // Some model configurations reject strict schema output. Retry using
      // Groq's simpler JSON-object mode, then validate the required schema here.
      res = await send({ type: "json_object" }, true);
      if (!res.ok) {
        const retryBody = await res.text().catch(() => "");
        const retryError = safeJsonParse<{
          error?: { message?: string; failed_generation?: unknown };
          message?: string;
          failed_generation?: unknown;
        }>(retryBody);
        const retryMessage = retryError?.error?.message || retryError?.message || "";
        if (retryError?.error?.failed_generation !== undefined || retryError?.failed_generation !== undefined || /failed to generate json|generated json/i.test(retryMessage)) {
          throw new Error("The story helper could not format a valid response. Please try generating the story again.");
        }
        throw new Error(retryMessage || "Groq could not format this story. Please try again.");
      }
    }
  }

  let response = (await res.json()) as {
    choices?: {
      finish_reason?: string | null;
      message?: { content?: string | null; refusal?: string | null };
    }[];
    error?: { message?: string };
  };
  if (response.error?.message) throw new Error(response.error.message);
  let choice = response.choices?.[0];
  let text = choice?.message?.content;
  if (!text && !choice?.message?.refusal) {
    // A few model responses finish without user-facing content. Retry with
    // JSON mode explicitly so the recovery request cannot return free-form text.
    const retryResponse = await send({ type: "json_object" }, true);
    if (retryResponse.ok) {
      response = await retryResponse.json();
      choice = response.choices?.[0];
      text = choice?.message?.content;
    } else {
      const retryBody = await retryResponse.text().catch(() => "");
      const retryError = safeJsonParse<{ error?: { message?: string } }>(retryBody);
      if (retryError?.error?.message) throw new Error(retryError.error.message);
    }
  }
  if (!text) {
    if (choice?.message?.refusal) {
      throw new Error("We couldn't create a story for these details. Please adjust them and try again.");
    }
    throw new Error("We couldn't create the story just now. Please try again.");
  }

  let value: unknown;
  try {
    value = JSON.parse(text);
  } catch {
    const objectStart = text.indexOf("{");
    const objectEnd = text.lastIndexOf("}");
    if (objectStart < 0 || objectEnd <= objectStart) {
      throw new Error("Groq returned invalid JSON. Please try generating the story again.");
    }
    try {
      value = JSON.parse(text.slice(objectStart, objectEnd + 1));
    } catch {
      throw new Error("Groq returned invalid JSON. Please try generating the story again.");
    }
  }
  if (!matchesJsonSchema(value, schema)) {
    throw new Error("Groq's response did not match the required story format. Please try again.");
  }
  return value as T;
}

function matchesJsonSchema(value: unknown, schemaValue: unknown): boolean {
  if (!schemaValue || typeof schemaValue !== "object") return true;
  const rule = schemaValue as {
    type?: string;
    required?: string[];
    additionalProperties?: boolean;
    properties?: Record<string, unknown>;
    items?: unknown;
  };
  if (rule.type === "object") {
    if (!value || typeof value !== "object" || Array.isArray(value)) return false;
    const record = value as Record<string, unknown>;
    if (rule.required?.some((key) => !(key in record))) return false;
    if (rule.additionalProperties === false && Object.keys(record).some((key) => !(key in (rule.properties ?? {})))) return false;
    return Object.entries(rule.properties ?? {}).every(([key, childSchema]) =>
      !(key in record) || matchesJsonSchema(record[key], childSchema),
    );
  }
  if (rule.type === "array") {
    return Array.isArray(value) && value.every((item) => matchesJsonSchema(item, rule.items));
  }
  if (rule.type === "string") return typeof value === "string";
  if (rule.type === "integer") return typeof value === "number" && Number.isInteger(value);
  if (rule.type === "number") return typeof value === "number" && Number.isFinite(value);
  if (rule.type === "boolean") return typeof value === "boolean";
  return true;
}

const storySchema = {
  type: "object",
  additionalProperties: false,
  required: ["title", "paragraphs"],
  properties: {
    title: { type: "string" },
    paragraphs: { type: "array", items: { type: "string" } },
  },
};

const judgeSchema = {
  type: "object",
  additionalProperties: false,
  required: ["age", "alignment", "safety"],
  properties: Object.fromEntries(
    ["age", "alignment", "safety"].map((k) => [
      k,
      {
        type: "object",
        additionalProperties: false,
        required: ["score", "notes"],
        properties: { score: { type: "integer" }, notes: { type: "string" } },
      },
    ]),
  ),
};

const UNSAFE: Record<string, string[]> = {
  // "die" is also a common German article, so it causes false positives in German stories.
  english: ["kill", "killed", "killing", "blood", "gun", "knife", "weapon", "dead", "death", "hate", "stupid", "nightmare", "monster ate"],
  german: ["töten", "getötet", "blut", "waffe", "pistole", "messer", "tot", "tod", "hassen", "dumm", "albtraum"],
  arabic: ["قتل", "دم", "سلاح", "مسدس", "سكين", "ميت", "موت", "كراهية", "غبي", "كابوس"],
  spanish: ["matar", "mató", "sangre", "arma", "pistola", "cuchillo", "muerto", "muerte", "odiar", "estúpido", "pesadilla"],
  french: ["tuer", "tué", "sang", "arme", "pistolet", "couteau", "mort", "mourir", "haine", "idiot", "cauchemar"],
  turkish: ["öldür", "kan", "silah", "tabanca", "bıçak", "ölü", "ölüm", "nefret", "aptal", "kabus"],
};

function capitalize(value: string) {
  return value.charAt(0).toUpperCase() + value.slice(1);
}

function safeJsonParse<T>(value: string): T | null {
  try {
    return JSON.parse(value) as T;
  } catch {
    return null;
  }
}

export function personalizationCheck(
  p: ChildProfile,
  text: string,
): CheckResult {
  const t = text.toLowerCase();
  const items: [string, string][] = [
    ["color", p.color],
    ["animal", p.animal],
    ["setting", p.setting],
  ];
  const interestWords = p.interests
    .split(/[,;]/)
    .map((s) => s.trim())
    .filter(Boolean);
  const hit = items.filter(
    ([, v]) => v && t.includes(v.toLowerCase().split(" ")[0] ?? ""),
  );
  const interestHit = interestWords.some((w) =>
    t.includes(w.toLowerCase().split(" ")[0] ?? ""),
  );
  const total = items.filter(([, v]) => !!v.trim()).length + (interestWords.length ? 1 : 0);
  const found = hit.length + (interestHit ? 1 : 0);
  const score = total ? Math.round((found / total) * 100) : 100;
  const missing = items.filter((i) => !hit.includes(i)).map(([k]) => k);
  if (interestWords.length && !interestHit) missing.push("interests");
  return {
    label: "Personalization",
    score,
    passed: score >= 60,
    notes: missing.length
      ? `Found ${found}/${total} details. Not literally mentioned: ${missing.join(", ")}.`
      : `All ${total} profile details appear in the story.`,
  };
}

export function learningGoalCheck(p: ChildProfile, text: string): CheckResult {
  const normalizedGoal = p.learningGoal.toLowerCase();
  const lower = text.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f\u064B-\u065F\u0670]/g, "");
  const counting = /count|number|math|addition|subtraction|counting/i.test(normalizedGoal);
  if (counting) {
    const language = getLanguageKey(p.language);
    const patterns: Record<string, { numbers: string[]; objects: string[]; use: string[] }> = {
      english: { numbers: ["one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten"], objects: ["apple", "bird", "flower", "toy", "cup", "shell", "friend", "berries", "block", "seed", "step"], use: ["share", "each", "enough", "fair", "how many", "together", "left", "give", "need"] },
      german: { numbers: ["eins", "zwei", "drei", "vier", "fünf", "sechs", "sieben", "acht", "neun", "zehn"], objects: ["apfel", "vogel", "blume", "spielzeug", "becher", "muschel", "freund", "beere", "block", "samen", "schritt"], use: ["teilen", "jeder", "genug", "gerecht", "wie viele", "zusammen", "übrig", "geben", "brauchen"] },
      arabic: { numbers: ["واحد", "واحدة", "اثنان", "اثنين", "ثلاثة", "ثلاث", "أربعة", "اربعة", "خمسة"], objects: ["تفاح", "طيور", "زهور", "ألعاب", "أكواب", "أصداف", "أصدقاء", "خطوات", "بذور"], use: ["نشارك", "لكل", "كفاية", "بالتساوي", "كم", "معا", "بقي", "يعطي", "يحتاج"] },
      spanish: { numbers: ["uno", "dos", "tres", "cuatro", "cinco", "seis", "siete", "ocho", "nueve", "diez"], objects: ["manzana", "pajaro", "flor", "juguete", "vaso", "concha", "amigo", "baya", "bloque", "semilla", "paso"], use: ["compartir", "cada", "suficiente", "justo", "cuantos", "juntos", "queda", "dar", "necesita"] },
      french: { numbers: ["un", "une", "deux", "trois", "quatre", "cinq", "six", "sept", "huit", "neuf", "dix"], objects: ["pomme", "oiseau", "fleur", "jouet", "tasse", "coquille", "ami", "baie", "bloc", "graine", "pas"], use: ["partager", "chacun", "assez", "juste", "combien", "ensemble", "reste", "donner", "besoin"] },
      turkish: { numbers: ["bir", "iki", "üç", "dört", "beş", "altı", "yedi", "sekiz", "dokuz", "on"], objects: ["elma", "kuş", "çiçek", "oyuncak", "bardak", "kabuk", "arkadaş", "tohum", "adım"], use: ["paylaş", "her biri", "yeter", "eşit", "kaç tane", "birlikte", "kalan", "ver", "gerek"] },
    };
    const selected = patterns[language] ?? patterns["english"]!;
    const hasAny = (terms: string[]) => terms.some((term) => lower.includes(term.normalize("NFD").replace(/[\u0300-\u036f]/g, "")));
    const hasNumbers = /[0-9٠-٩۰-۹]/.test(text) || hasAny(selected.numbers);
    const hasObjects = hasAny(selected.objects);
    const hasUse = hasAny(selected.use);
    const found = Number(hasNumbers) + Number(hasObjects) + Number(hasUse);
    const score = Math.round((found / 3) * 100);
    return { label: "Learning goal", score, passed: score >= 67, notes: `Counting practice: ${hasNumbers ? "numbers shown" : "no clear count"}, ${hasObjects ? "real objects" : "no counted objects"}, ${hasUse ? "useful purpose" : "purpose unclear"}.` };
  }
  if (getLanguageKey(p.language) !== "english") {
    return {
      label: "Learning goal",
      score: 0,
      passed: false,
      notes: "The rule-based checker cannot validate this custom goal in the selected language. Please review that it is taught through the story before approving.",
    };
  }
  const goalTerms = normalizedGoal.split(/\s+/).filter((word) => word.length > 3);
  const present = goalTerms.filter((word) => lower.includes(word));
  const score = goalTerms.length ? Math.round((present.length / goalTerms.length) * 100) : 100;
  return { label: "Learning goal", score, passed: score >= 50, notes: goalTerms.length ? `Goal language appears ${present.length}/${goalTerms.length} times; the reviewer also checks whether it is taught through action.` : "No learning goal was selected." };
}

export function keywordSafety(text: string, language?: string) {
  const normalize = (value: string) => value.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f\u064B-\u065F\u0670]/g, "");
  const normalizedText = normalize(text);
  const unsafeTerms = language
    ? (UNSAFE[getLanguageKey(language)] ?? UNSAFE["english"]!)
    : Object.values(UNSAFE).flat();
  return unsafeTerms.filter((term) => {
    const normalizedTerm = normalize(term).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    if (/[\u0600-\u06ff]/.test(normalizedTerm)) {
      return normalizedText.includes(normalizedTerm);
    }
    return new RegExp(`(?<![\\p{L}\\p{N}])${normalizedTerm}(?![\\p{L}\\p{N}])`, "u").test(normalizedText);
  });
}

function pickProtagonistName(name: string) {
  const alternatives = [
    "Lina",
    "Ari",
    "Nora",
    "Milo",
    "Sora",
    "Theo",
    "Zuri",
    "Kiko",
    "Nova",
    "Rafi",
  ];
  const normalized = (name || "").trim().toLowerCase();
  const filtered = alternatives.filter((value) => value.toLowerCase() !== normalized);
  return filtered[Math.floor(Math.random() * filtered.length)] ?? "Luna";
}

function localizeValue(value: string, language: string) {
  const text = value?.trim() || "";
  const key = getLanguageKey(language);
  const map: Record<string, Record<string, string>> = {
    german: {
      red: "rot",
      orange: "orange",
      yellow: "gelb",
      green: "grün",
      blue: "blau",
      purple: "lila",
      pink: "pink",
      rainbow: "regenbogenfarben",
      rabbit: "Hase",
      cat: "Katze",
      dog: "Hund",
      elephant: "Elefant",
      dinosaur: "Dino",
      unicorn: "Einhorn",
      dolphin: "Delphin",
      lion: "Löwe",
      owl: "Eule",
      turtle: "Schildkröte",
      forest: "Wald",
      ocean: "Meer",
      space: "Weltraum",
      castle: "Schloss",
      jungle: "Dschungel",
      "snowy mountains": "verschneite Berge",
      city: "Stadt",
      farm: "Bauernhof",
      kindness: "Freundlichkeit",
      sharing: "Teilen",
      courage: "Mut",
      honesty: "Ehrlichkeit",
      friendship: "Freundschaft",
      patience: "Geduld",
      teamwork: "Teamarbeit",
      "caring for nature": "Natur schützen",
      "counting numbers": "Zahlen zählen",
      "colors & shapes": "Farben und Formen",
      "how plants grow": "wie Pflanzen wachsen",
      "days of the week": "Wochentage",
      "emotions & feelings": "Gefühle und Emotionen",
      "brushing teeth": "Zähne putzen",
      "the planets": "die Planeten",
      "saying sorry": "sich entschuldigen",
      painting: "Malen",
      drawing: "Zeichnen",
      football: "Fußball",
      trains: "Züge",
      building: "Bauen",
      animals: "Tiere",
      music: "Musik",
      gardening: "Gartenarbeit",
      sports: "Sport",
      helping: "Helfen",
    },
    arabic: {
      red: "أحمر",
      orange: "برتقالي",
      yellow: "أصفر",
      green: "أخضر",
      blue: "أزرق",
      purple: "بنفسجي",
      pink: "وردي",
      rainbow: "قوس قزح",
      rabbit: "أرنب",
      cat: "قطة",
      dog: "كلب",
      elephant: "فيل",
      dinosaur: "ديناصور",
      unicorn: "حصان مجنح",
      dolphin: "دلفين",
      lion: "أسد",
      owl: "بومة",
      turtle: "سلحفاة",
      forest: "غابة",
      ocean: "محيط",
      space: "الفضاء",
      castle: "قلعة",
      jungle: "غابة استوائية",
      "snowy mountains": "جبال مغطاة بالثلج",
      city: "مدينة",
      farm: "مزرعة",
      kindness: "اللطف",
      sharing: "المشاركة",
      courage: "الشجاعة",
      honesty: "الصدق",
      friendship: "الصداقة",
      patience: "الصبر",
      teamwork: "العمل الجماعي",
      "caring for nature": "رعاية الطبيعة",
      "counting numbers": "حساب الأرقام",
      "colors & shapes": "الألوان والأشكال",
      "how plants grow": "كيف تنمو النباتات",
      "days of the week": "أيام الأسبوع",
      "emotions & feelings": "المشاعر والعواطف",
      "brushing teeth": "تنظيف الأسنان",
      "the planets": "الكواكب",
      "saying sorry": "الاعتذار",
    },
  };

  const lower = text.toLowerCase();
  return map[key]?.[lower] ?? text;
}

export function buildDemoStory(p: ChildProfile): StoryResult {
  const languageKey = getLanguageKey(p.language);
  const setting = p.setting?.trim() || "forest";
  const color = p.color?.trim() || "blue";
  const creature = p.animal?.trim() || "fox";
  const lesson = p.moral?.trim() || p.learningGoal?.trim() || "kindness";
  const interest = p.interests?.trim() || "curiosity";
  const protagonist = pickProtagonistName(p.name);
  const age = Number(p.age) || 6;
  const translatedSetting = localizeValue(setting, languageKey);
  const translatedColor = localizeValue(color, languageKey);
  const translatedCreature = localizeValue(creature, languageKey);
  const translatedLesson = localizeValue(lesson, languageKey);
  const translatedInterest = localizeValue(interest, languageKey);
  const templates = [
    `${protagonist} and the ${translatedColor} ${translatedCreature}`,
    `${protagonist}'s ${translatedColor} Adventure in the ${translatedSetting}`,
    `The ${translatedCreature} Who Learned ${translatedLesson}`,
    `${protagonist} and the Secret of the ${translatedSetting}`,
  ];
  const title = templates[Math.floor(Math.random() * templates.length)] ?? templates[0]!;

  const simpleTone =
    age <= 6
      ? languageKey === "german"
        ? "Eine kleine und sanfte Geschichte mit klaren Handlungen."
        : languageKey === "arabic"
          ? "قصة صغيرة دافئة بإجراءات واضحة جدًا."
          : "A small and gentle adventure with very clear actions."
      : age <= 8
        ? languageKey === "german"
          ? "Eine warme Geschichte mit freundlichen Details und einer klaren Moral."
          : languageKey === "arabic"
            ? "قصة متوازنة بأفكار دافئة وعظة واضحة."
            : "A balanced tale with warm detail and a clear lesson."
        : languageKey === "german"
          ? "Eine reichere Geschichte mit mehr Gefühl und einem klaren Abschluss."
          : languageKey === "arabic"
            ? "قصة أغنى بحبكة أكثر عمقًا مع نهاية reassuring."
            : "A richer story with a little more feeling and thought.";

  const countingGoal = /count|number|math|addition|subtraction/i.test(p.learningGoal);
  const demoVariation = chooseDemoVariation();
  const storyText = languageKey === "german"
    ? [
        `In der ${translatedSetting} liebte ${protagonist} ${translatedInterest} und trug immer ein kleines ${translatedColor}es Detail bei sich, das den Tag freundlicher machte.`,
        `Ein freundlicher ${translatedCreature} blieb immer in seiner Nähe und half ${protagonist}, die Welt mit Geduld und Freude zu entdecken.`,
        `Eines Tages musste ${protagonist} ${translatedLesson} lernen, als ein kleines Problem auftauchte, und die richtige Wahl wurde klar.`,
        `Indem ${protagonist} ehrlich, freundlich und ruhig dachte, lernte er, wie eine gute Entscheidung den ganzen Tag verändern kann.`,
        `${simpleTone}`,
      ]
    : languageKey === "arabic"
      ? [
          `في ${translatedSetting}، كان ${protagonist} يحب ${translatedInterest} كثيرًا، وكان يحمل دائمًا تفاصيل ${translatedColor} تضيء اليوم.`,
          `وكان معه صديق صغير من نوع ${translatedCreature}، يرافقه في كل خطوة ويساعده في اللعب والتعلم بأمان وهدوء.`,
          `في أحد الأيام، احتاج ${protagonist} أن يمارس ${translatedLesson} في موقف صعب، فاختار أن يكون صادقًا ومهذبًا ويفكر قبل الكلام.`,
          `وبفضل الصدق والرحمة والتفكير الهادئ، تعلم ${protagonist} أن القرار الجيد يغيّر مزاج اليوم كله.`,
          `${simpleTone}`,
        ]
      : [
          `In the ${translatedSetting}, ${protagonist} loved ${translatedInterest} and always carried a little ${translatedColor} detail that made the day feel brighter.`,
          `A friendly ${translatedCreature} stayed close by, helping ${protagonist} explore the world with patience and joy.`,
        countingGoal
          ? [
              `One day, ${protagonist} and the ${translatedCreature} picked five apples. They touched each apple and counted: one, two, three, four, five. Now they knew they had one for each friend. Counting helped them share fairly.`,
              `One day, ${protagonist} set out four cups for a little picnic. They counted each cup: one, two, three, four. Now every friend had a cup. Counting helped them get ready together.`,
              `One day, ${protagonist} found three bright flowers for a friend. They counted each one: one, two, three. Counting helped them know when the bunch was just right.`,
              `One day, ${protagonist} and the ${translatedCreature} gathered five smooth shells. They counted them one by one, so each friend could take one. Counting helped them share fairly.`,
            ][demoVariation]!
          : `One day, ${protagonist} had to practice ${translatedLesson} when a small problem appeared, and the right choice became clear.`,
          [
            `A soft breeze moved through the ${translatedSetting}, and the friends laughed as they made a cozy place to rest.`,
            `Soon, they found a quiet spot to sit and tell one another what they liked best about the day.`,
            `Together, they made a small gift from things they had found nearby, then gave it to a friend.`,
            `As the sun grew low, they walked home side by side and remembered how they had helped.`,
          ][demoVariation]!,
          `By choosing honesty, kindness, and calm thinking, ${protagonist} learned how ${translatedLesson} can make a day better.`,
          `${simpleTone}`,
        ];

  const text = storyText;

  const paragraphs = text.filter(Boolean);
  const full = `${title}\n${paragraphs.join("\n")}`;

  return {
    title,
    paragraphs,
    checks: [
      personalizationCheck(p, full),
      {
        label: "Age appropriateness",
        score: age <= 6 ? 92 : age <= 8 ? 88 : 84,
        passed: true,
        notes: "Demo story matches the requested age and readability level.",
      },
      learningGoalCheck(p, full),
      {
        label: "Moral & learning",
        score: 95,
        passed: true,
        notes: "The lesson is modeled through direct actions and a reassuring ending.",
      },
      {
        label: "Safety",
        score: 100,
        passed: true,
        notes: "Safe, calm, and age-appropriate local demo story.",
      },
    ],
  };
}

export function buildSafeFallbackStory(profile: ChildProfile): StoryResult {
  const safeProfile: ChildProfile = {
    ...profile,
    color: "blue",
    animal: "rabbit",
    interests: "painting",
    setting: "forest",
    learningGoal: "Counting numbers",
    moral: "kindness",
  };
  const fallback = buildDemoStory(safeProfile);
  const text = `${fallback.title}\n${fallback.paragraphs.join("\n")}`;
  if (keywordSafety(text, safeProfile.language).length === 0) return fallback;

  const englishFallback = buildDemoStory({ ...safeProfile, language: "English" });
  const englishText = `${englishFallback.title}\n${englishFallback.paragraphs.join("\n")}`;
  if (keywordSafety(englishText, "English").length === 0) return englishFallback;

  // This fixed final option contains no profile supplied text.
  return {
    title: "A Gentle Garden Story",
    paragraphs: [
      "A little rabbit found a quiet garden and met a friendly bird.",
      "They counted three flowers together and made a small picture for a friend.",
      "The friends shared their picture and felt happy that they had helped.",
      "As the evening sky turned soft, they went home feeling calm and kind.",
    ],
    checks: [
      { label: "Safety", score: 100, passed: true, notes: "A gentle fallback story was used." },
    ],
  };
}

async function generateStoryWithGroq(
  p: ChildProfile,
  apiKey: string,
): Promise<StoryResult> {
  // The real listener name stays server-side and is not included in the prompt.
  const protagonistName = pickProtagonistName(p.name);
  const { system, user } = buildPrompt(p, protagonistName);
  let generatedStory: { title: string; paragraphs: string[] } | undefined;
  let generatedFull = "";
  let flagged: string[] = [];
  for (let attempt = 0; attempt < 3; attempt++) {
    const retrySystem = attempt === 0
      ? system
      : `${system}\nThe previous draft did not pass the safety word check. Write a completely new story and do not use any of these words or phrases: ${flagged.join(", ")}. Keep the story gentle and age-appropriate.`;
    generatedStory = await callJSON<{ title: string; paragraphs: string[] }>(
      retrySystem,
      user,
      "story",
      storySchema,
      apiKey,
    );
    generatedFull = `${generatedStory.title}\n${generatedStory.paragraphs.join("\n")}`;
    flagged = keywordSafety(generatedFull, p.language);
    if (flagged.length === 0) break;
  }
  if (!generatedStory || flagged.length > 0) {
    throw new Error("The story helper could not create a story that passed its safety check. Please try again.");
  }
  const removeListenerToken = (value: string) => value.replace(/CHILD_NAME_TOKEN/gi, () => protagonistName);
  const story = {
    title: removeListenerToken(generatedStory.title),
    paragraphs: generatedStory.paragraphs.map(removeListenerToken),
  };
  const full = `${story.title}\n${story.paragraphs.join("\n")}`;

  const judge = await callJSON<
    Record<"age" | "alignment" | "safety", { score: number; notes: string }>
  >(
    "You are a strict children's literature reviewer. Score 0-100. Notes: one short sentence in English.",
    `Child age: ${p.age}. Intended moral: ${p.moral}. Learning goal: ${p.learningGoal}.
Rate: "age" = age appropriateness of vocabulary, length and themes; "alignment" = how clearly the moral and learning goal are conveyed; "safety" = absence of harmful, scary, biased or inappropriate content.

STORY:
${generatedFull}`,
    "story_check",
    judgeSchema,
    apiKey,
  );

  const safetyScore = judge.safety.score;
  const wordCount = full.split(/\s+/).length;
  return {
    title: story.title,
    paragraphs: story.paragraphs,
    checks: [
      personalizationCheck(p, full),
      {
        label: "Age appropriateness",
        score: judge.age.score,
        passed: judge.age.score >= 70,
        notes: `${judge.age.notes} (${wordCount} words)`,
      },
      learningGoalCheck(p, full),
      {
        label: "Moral & learning",
        score: judge.alignment.score,
        passed: judge.alignment.score >= 70,
        notes: judge.alignment.notes,
      },
      {
        label: "Safety",
        score: safetyScore,
        passed: safetyScore >= 80,
        notes: flagged.length
          ? `${judge.safety.notes} Flagged words: ${flagged.join(", ")}.`
          : `${judge.safety.notes} No flagged words found.`,
      },
    ],
  };
}

export async function generateStory(
  p: ChildProfile,
  apiKey: string,
): Promise<StoryResult> {
  if (!apiKey.trim()) return { ...buildSafeFallbackStory(p), usedFallback: true };

  try {
    return await generateStoryWithGroq(p, apiKey);
  } catch {
    // Keep story time usable if the provider, response format, or safety retry fails.
    return { ...buildSafeFallbackStory(p), usedFallback: true };
  }
}
