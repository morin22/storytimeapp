import { createFileRoute } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { createStory } from "@/lib/story.functions";
import type { StoryResult } from "@/server/story.server";
import { ThemeScene } from "@/components/ThemeScene";
import {
  ANIMALS,
  COLORS,
  LANGUAGES,
  LEARNING,
  MORALS,
  SETTINGS,
} from "@/lib/theme";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Story Time — Personalized Stories for Kids" },
      {
        name: "description",
        content:
          "Answer a few playful questions and get a safe, personalized AI story for your child.",
      },
      {
        property: "og:title",
        content: "Story Time — Personalized Stories for Kids",
      },
      {
        property: "og:description",
        content:
          "Answer a few playful questions and get a safe, personalized AI story for your child.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Index,
});

type Answers = {
  name: string;
  age: number;
  language: string;
  country: string;
  color: string;
  animal: string;
  interests: string;
  setting: string;
  learningGoal: string;
  moral: string;
};

type SavedProfile = {
  id: string;
  name: string;
  age: number;
  language: string;
  country: string;
  color: string;
  animal: string;
  interests: string;
  setting: string;
  learningGoal: string;
  moral: string;
  createdAt: number;
};

const editableProfileFields = [
  ["name", "Child name"],
  ["age", "Age"],
  ["language", "Story language"],
  ["country", "Country or region"],
  ["color", "Favorite color"],
  ["animal", "Favorite animal"],
  ["interests", "Interests"],
  ["setting", "Story setting"],
  ["learningGoal", "Learning goal"],
  ["moral", "Value to learn"],
] as const;

const STORAGE_KEYS = {
  lastProfile: "storytime:last-profile",
  savedProfiles: "storytime:saved-profiles",
  lastStory: "storytime:last-story",
};

const initial: Answers = {
  name: "",
  age: 5,
  language: "English",
  country: "",
  color: "",
  animal: "",
  interests: "",
  setting: "",
  learningGoal: "",
  moral: "",
};

function makeEmergencyStory(language: string): StoryResult {
  const key = language.toLowerCase();
  const copy = key.includes("arab")
    ? {
        title: "مساعدة صغيرة في الحديقة",
        paragraphs: [
          "وجد أرنب صغير حديقة هادئة، وقابل عصفورًا لطيفًا.",
          "زرعا بذرة معًا، ثم عدّا ثلاث زهور جميلة.",
          "صنع الصديقان صورة صغيرة وقدّماها لصديق ليسعد بها.",
          "تعلّما أن اللطف والصبر يجعلان اليوم أجمل.",
        ],
      }
    : key.includes("german") || key.includes("deutsch")
      ? {
          title: "Die kleinen Gartenfreunde",
          paragraphs: [
            "Ein kleiner Hase fand einen ruhigen Garten und traf einen freundlichen Vogel.",
            "Gemeinsam pflanzten sie einen Samen und zählten drei schöne Blumen.",
            "Die Freunde malten ein kleines Bild und schenkten es einem Freund.",
            "Sie lernten: Geduld und Freundlichkeit machen den Tag schön.",
          ],
        }
      : key.includes("span") || key.includes("espa")
        ? {
            title: "Los pequeños amigos del jardín",
            paragraphs: [
              "Un conejito encontró un jardín tranquilo y conoció a un pájaro amable.",
              "Juntos plantaron una semilla y contaron tres flores bonitas.",
              "Los amigos hicieron un dibujo y se lo regalaron a otra persona.",
              "Aprendieron que la paciencia y la bondad alegran el día.",
            ],
          }
        : key.includes("french") || key.includes("fran")
          ? {
              title: "Les amis du petit jardin",
              paragraphs: [
                "Un petit lapin trouva un jardin paisible et rencontra un oiseau gentil.",
                "Ensemble, ils plantèrent une graine et comptèrent trois jolies fleurs.",
                "Les amis dessinèrent une image et l’offrirent à un autre ami.",
                "Ils apprirent que la patience et la gentillesse rendent la journée belle.",
              ],
            }
          : key.includes("turk")
            ? {
                title: "Küçük Bahçe Dostları",
                paragraphs: [
                  "Küçük bir tavşan sessiz bir bahçe buldu ve nazik bir kuşla tanıştı.",
                  "Birlikte bir tohum ektiler ve üç güzel çiçek saydılar.",
                  "Arkadaşlar küçük bir resim yapıp başka bir dosta hediye ettiler.",
                  "Sabır ve iyiliğin günü güzelleştirdiğini öğrendiler.",
                ],
              }
            : {
                title: "The Little Garden Friends",
                paragraphs: [
                  "A little rabbit found a quiet garden and met a friendly bird.",
                  "Together, they planted a seed and counted three lovely flowers.",
                  "The friends made a small picture and gave it to someone they cared about.",
                  "They learned that patience and kindness can make a day brighter.",
                ],
              };

  return {
    ...copy,
    checks: [{ label: "Safety", score: 100, passed: true, notes: "A gentle backup story was used." }],
    usedFallback: true,
  };
}

function readStorageJSON<T>(key: string, fallback: T): T {
  if (typeof window === "undefined") return fallback;
  try {
    const raw = window.localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

function Chip({
  active,
  onClick,
  children,
}: {
  active: boolean;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`rounded-2xl border-2 px-4 py-3 text-lg font-semibold transition-all hover:-translate-y-0.5 ${
        active
          ? "border-primary bg-primary text-primary-foreground shadow-bubbly"
          : "border-border bg-card hover:bg-secondary"
      }`}
    >
      {children}
    </button>
  );
}

function BigButton({
  children,
  variant = "primary",
  ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: "primary" | "ghost";
}) {
  return (
    <button
      {...props}
      className={`rounded-full px-8 py-4 font-display text-xl font-semibold transition-all disabled:opacity-40 ${
        variant === "primary"
          ? "bg-primary text-primary-foreground shadow-bubbly hover:-translate-y-0.5 active:translate-y-1 active:shadow-none"
          : "bg-muted text-muted-foreground hover:bg-secondary"
      }`}
    >
      {children}
    </button>
  );
}

const input =
  "w-full rounded-2xl border-2 border-border bg-card px-5 py-4 text-xl outline-none focus:border-primary";

type VoiceGender = "girl" | "boy";

function voiceLanguagePrefix(language: string) {
  if (/arab/i.test(language)) return "ar";
  if (/german|deutsch/i.test(language)) return "de";
  if (/spanish|español/i.test(language)) return "es";
  if (/french|français/i.test(language)) return "fr";
  if (/turkish|türkçe/i.test(language)) return "tr";
  return "en";
}

function voiceLanguageTag(language: string) {
  if (/arab/i.test(language)) return "ar-SA";
  if (/german|deutsch/i.test(language)) return "de-DE";
  if (/spanish|español/i.test(language)) return "es-ES";
  if (/french|français/i.test(language)) return "fr-FR";
  if (/turkish|türkçe/i.test(language)) return "tr-TR";
  return "en-US";
}

function chooseDeviceVoice(
  voices: SpeechSynthesisVoice[],
  language: string,
  gender: VoiceGender,
) {
  const languagePrefix = voiceLanguagePrefix(language);
  const matches = voices.filter((voice) => voice.lang.toLowerCase().startsWith(languagePrefix));
  const hints = gender === "girl"
    ? /samantha|ava|allison|susan|karen|victoria|tessa|moira|fiona|anna|monica|paulina|amelie|yelda|female|standard-a|wavenet-a/i
    : /alex|daniel|fred|tom|jorge|juan|thomas|markus|yannick|cem|maged|male|standard-b|wavenet-b/i;
  const genderMatch = matches.find((voice) => hints.test(voice.name));
  if (genderMatch) return genderMatch;
  if (matches.length === 1) return matches[0] ?? null;
  return gender === "girl" ? matches[0] ?? null : matches.at(-1) ?? null;
}

function Index() {
  const [a, setA] = useState<Answers>(() => ({
    ...initial,
    ...readStorageJSON(STORAGE_KEYS.lastProfile, initial),
  }));
  const [step, setStep] = useState(0);
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<StoryResult | null>(() =>
    readStorageJSON(STORAGE_KEYS.lastStory, null),
  );
  const [approved, setApproved] = useState(false);
  const [savedProfiles, setSavedProfiles] = useState<SavedProfile[]>(() =>
    readStorageJSON(STORAGE_KEYS.savedProfiles, [] as SavedProfile[]).map((profile) => ({ ...profile, country: profile.country ?? "" })),
  );
  const [activeProfileId, setActiveProfileId] = useState<string | null>(null);
  const [editingProfileId, setEditingProfileId] = useState<string | null>(null);
  const [profileDraft, setProfileDraft] = useState<SavedProfile | null>(null);
  const run = useServerFn(createStory);
  const set = <K extends keyof Answers>(k: K, v: Answers[K]) =>
    setA((p) => ({ ...p, [k]: v }));
  const kid = a.name.trim() || "your child";

  const saveCurrentProfile = () => {
    const profileName = a.name.trim() || "Child";
    const existing = activeProfileId ? savedProfiles.find((p) => p.id === activeProfileId) : undefined;
    const entry: SavedProfile = {
      id: existing?.id ?? `${profileName}-${Date.now()}`,
      name: profileName,
      age: Number(a.age) || 5,
      language: a.language,
      country: a.country,
      color: a.color,
      animal: a.animal,
      interests: a.interests,
      setting: a.setting,
      learningGoal: a.learningGoal,
      moral: a.moral,
      createdAt: existing?.createdAt ?? Date.now(),
    };

    setSavedProfiles((current) => {
      const next = [
        entry,
        ...current.filter((item) => item.id !== entry.id),
      ];

      if (typeof window !== "undefined") {
        window.localStorage.setItem(
          STORAGE_KEYS.savedProfiles,
          JSON.stringify(next),
        );
      }

      return next;
    });
    setActiveProfileId(entry.id);
  };

  const loadSavedProfile = (profile: SavedProfile) => {
    setActiveProfileId(profile.id);
    setA({
      name: profile.name,
      age: profile.age,
      language: profile.language,
      country: profile.country ?? "",
      color: profile.color,
      animal: profile.animal,
      interests: profile.interests,
      setting: profile.setting,
      learningGoal: profile.learningGoal,
      moral: profile.moral,
    });
    setStep(0);
  };

  const answersFromProfile = (profile: SavedProfile): Answers => ({
    name: profile.name,
    age: profile.age,
    language: profile.language,
    country: profile.country ?? "",
    color: profile.color,
    animal: profile.animal,
    interests: profile.interests,
    setting: profile.setting,
    learningGoal: profile.learningGoal,
    moral: profile.moral,
  });

  const deleteSavedProfile = (id: string) => {
    setSavedProfiles((current) => {
      const next = current.filter((profile) => profile.id !== id);
      window.localStorage.setItem(STORAGE_KEYS.savedProfiles, JSON.stringify(next));
      return next;
    });
    if (activeProfileId === id) setActiveProfileId(null);
    if (editingProfileId === id) {
      setEditingProfileId(null);
      setProfileDraft(null);
    }
  };

  const editSavedProfile = (profile: SavedProfile) => {
    setEditingProfileId(profile.id);
    setProfileDraft({ ...profile });
  };

  const saveProfileEdits = () => {
    if (!profileDraft) return;
    const updated = { ...profileDraft, name: profileDraft.name.trim() || "Child" };
    setSavedProfiles((current) => {
      const next = current.map((profile) => profile.id === updated.id ? updated : profile);
      window.localStorage.setItem(STORAGE_KEYS.savedProfiles, JSON.stringify(next));
      return next;
    });
    if (activeProfileId === updated.id) {
      setA({
        name: updated.name,
        age: updated.age,
        language: updated.language,
        country: updated.country ?? "",
        color: updated.color,
        animal: updated.animal,
        interests: updated.interests,
        setting: updated.setting,
        learningGoal: updated.learningGoal,
        moral: updated.moral,
      });
    }
    setEditingProfileId(null);
    setProfileDraft(null);
  };

  useEffect(() => {
    if (typeof window !== "undefined") {
      window.localStorage.setItem(STORAGE_KEYS.lastProfile, JSON.stringify(a));
    }
  }, [a]);

  useEffect(() => {
    if (typeof window !== "undefined") {
      if (result) {
        window.localStorage.setItem(STORAGE_KEYS.lastStory, JSON.stringify(result));
      } else {
        window.localStorage.removeItem(STORAGE_KEYS.lastStory);
      }
    }
  }, [result]);

  const steps: {
    title: string;
    emoji: string;
    ok: boolean;
    body: ReactNode;
  }[] = [
    {
      title: "What's the hero's name?",
      emoji: "👋",
      ok: !!a.name.trim(),
      body: (
        <div>
          <input
            autoFocus
            className={input}
            placeholder="e.g. Lina"
            value={a.name}
            onChange={(e) => set("name", e.target.value)}
          />
          <p className="mt-3 text-left text-sm text-muted-foreground">Privacy: your child’s name is not sent to Groq or inserted into the story. Age, language, interests, goals, and story preferences are sent to create a personalized fictional story. Please don’t enter sensitive details.</p>
        </div>
      ),
    },
    {
      title: `How old is ${kid}?`,
      emoji: "🎂",
      ok: true,
      body: (
        <div className="flex flex-wrap justify-center gap-3">
          {Array.from({ length: 11 }, (_, i) => i + 2).map((n) => (
            <Chip key={n} active={a.age === n} onClick={() => set("age", n)}>
              {n}
            </Chip>
          ))}
        </div>
      ),
    },
    {
      title: "Which language for the story?",
      emoji: "🗣️",
      ok: !!a.language,
      body: (
        <div className="flex flex-wrap justify-center gap-3">
          {LANGUAGES.map((l) => (
            <Chip
              key={l}
              active={a.language === l}
              onClick={() => set("language", l)}
            >
              {l}
            </Chip>
          ))}
        </div>
      ),
    },
    {
      title: "Favorite color?",
      emoji: "🎨",
      ok: !!a.color,
      body: (
        <div className="flex flex-wrap justify-center gap-4">
          {Object.entries(COLORS).map(([n, c]) => (
            <button
              key={n}
              type="button"
              onClick={() => set("color", n)}
              className={`flex flex-col items-center gap-1 font-semibold transition-transform hover:scale-110 ${a.color === n ? "scale-110" : ""}`}
            >
              <span
                className={`size-16 rounded-full border-4 ${a.color === n ? "border-foreground" : "border-card"} shadow-soft`}
                style={{
                  background:
                    n === "Rainbow"
                      ? "conic-gradient(oklch(0.65 0.2 25),oklch(0.8 0.16 90),oklch(0.65 0.17 145),oklch(0.62 0.17 245),oklch(0.58 0.19 300),oklch(0.65 0.2 25))"
                      : c,
                }}
              />
              {n}
            </button>
          ))}
        </div>
      ),
    },
    {
      title: "Favorite animal?",
      emoji: "🐾",
      ok: !!a.animal,
      body: (
        <div className="flex flex-wrap justify-center gap-3">
          {Object.entries(ANIMALS).map(([n, v]) => (
            <Chip
              key={n}
              active={a.animal === n}
              onClick={() => set("animal", n)}
            >
              {v.emoji} {n}
            </Chip>
          ))}
        </div>
      ),
    },
    {
      title: `What does ${kid} love?`,
      emoji: "💡",
      ok: !!a.interests.trim(),
      body: (
        <input
          className={input}
          placeholder="e.g. drawing, football, trains"
          value={a.interests}
          onChange={(e) => set("interests", e.target.value)}
        />
      ),
    },
    {
      title: "Where should the story happen?",
      emoji: "🗺️",
      ok: !!a.setting,
      body: (
        <div className="flex flex-wrap justify-center gap-3">
          {Object.entries(SETTINGS).map(([n, v]) => (
            <Chip
              key={n}
              active={a.setting === n}
              onClick={() => set("setting", n)}
            >
              {v[0]} {n}
            </Chip>
          ))}
        </div>
      ),
    },
    {
      title: "Something to learn?",
      emoji: "📚",
      ok: !!a.learningGoal.trim(),
      body: (
        <div className="space-y-4">
          <div className="flex flex-wrap justify-center gap-3">
            {LEARNING.map((l) => (
              <Chip
                key={l}
                active={a.learningGoal === l}
                onClick={() => set("learningGoal", l)}
              >
                {l}
              </Chip>
            ))}
          </div>
          <input
            className={input}
            placeholder="…or type your own"
            value={a.learningGoal}
            onChange={(e) => set("learningGoal", e.target.value)}
          />
        </div>
      ),
    },
    {
      title: "Which value should it teach?",
      emoji: "🌟",
      ok: !!a.moral,
      body: (
        <div className="flex flex-wrap justify-center gap-3">
          {Object.entries(MORALS).map(([n, v]) => (
            <Chip
              key={n}
              active={a.moral === n}
              onClick={() => set("moral", n)}
            >
              {v[0]} {n}
            </Chip>
          ))}
        </div>
      ),
    },
  ];

  const themeStyle = {
    "--theme": COLORS[a.color] ?? "oklch(0.72 0.18 55)",
  } as CSSProperties;

  async function generate(profile: Answers = a) {
    setA(profile);
    setResult(null);
    setApproved(false);
    setLoading(true);
    try {
      setResult(await run({ data: profile }));
    } catch {
      setResult(makeEmergencyStory(profile.language));
    } finally {
      setLoading(false);
    }
  }

  const s = steps[step]!;
  const last = step === steps.length - 1;

  return (
    <div style={themeStyle} className="relative min-h-screen px-4 py-8">
      <ThemeScene animal={a.animal} setting={a.setting} moral={a.moral} />
      <header className="mx-auto mb-8 flex max-w-3xl items-center justify-center gap-3">
        <span className="text-4xl animate-wiggle">📖</span>
        <h1 className="font-display text-4xl font-bold text-primary">
          Story Time
        </h1>
      </header>

      {result ? approved ? (
        <StoryView
          result={result}
          name={a.name}
          language={a.language}
          animal={a.animal}
          onRestart={() => {
            setResult(null);
            setApproved(false);
            setStep(0);
            setA(initial);
          }}
        />
      ) : (
        <CaregiverReview
          result={result}
          childName={a.name}
          language={a.language}
          onApprove={() => setApproved(true)}
          onRegenerate={() => void generate(a)}
        />
      ) : loading ? (
        <div className="mx-auto max-w-xl rounded-3xl bg-card p-12 text-center shadow-soft animate-pop">
          <div className="mb-4 text-7xl animate-float">
            {ANIMALS[a.animal]?.emoji ?? "✨"}
          </div>
          <h2 className="text-3xl font-bold">Writing {kid}'s story…</h2>
          <p className="mt-2 text-lg text-muted-foreground">
            Sprinkling in magic and checking it's just right. This takes about a
            minute.
          </p>
        </div>
      ) : (
        <main className="mx-auto max-w-2xl">
          {savedProfiles.length > 0 && (
            <div className="mx-auto mb-6 max-w-2xl rounded-3xl border-2 border-border bg-card/80 p-4 shadow-soft">
              <div className="mb-3 text-center text-sm font-semibold uppercase tracking-[0.18em] text-muted-foreground">
                Saved accounts · saved on this device
              </div>
              <div className="grid gap-2">
                {savedProfiles.map((profile) => (
                  <div key={profile.id} className="rounded-2xl border border-primary/20 bg-primary/5 p-3 text-left">
                    <button type="button" onClick={() => loadSavedProfile(profile)} className="w-full text-left font-bold text-primary hover:underline">
                      {profile.name}, age {profile.age} · {profile.language}
                    </button>
                    <p className="mt-1 text-sm text-muted-foreground">Country/region: {profile.country || "—"} · Color: {profile.color || "—"} · Animal: {profile.animal || "—"} · Interests: {profile.interests || "—"} · Setting: {profile.setting || "—"} · Learning: {profile.learningGoal || "—"} · Value: {profile.moral || "—"}</p>
                    <div className="mt-2 flex gap-3 text-sm">
                      <button type="button" className="font-semibold text-primary underline" onClick={() => { setActiveProfileId(profile.id); void generate(answersFromProfile(profile)); }}>Generate story</button>
                      <button type="button" className="font-semibold text-primary underline" onClick={() => editSavedProfile(profile)}>Edit account</button>
                      <button type="button" className="font-semibold text-destructive underline" onClick={() => deleteSavedProfile(profile.id)}>Delete</button>
                    </div>
                    {editingProfileId === profile.id && profileDraft && (
                      <form className="mt-4 grid gap-3 border-t border-primary/20 pt-4 sm:grid-cols-2" onSubmit={(event) => { event.preventDefault(); saveProfileEdits(); }}>
                        {editableProfileFields.map(([field, label]) => (
                          <label key={field} className="text-left text-sm font-semibold">
                            {label}
                            <input
                              className="mt-1 w-full rounded-xl border border-border bg-background px-3 py-2 font-normal"
                              type={field === "age" ? "number" : "text"}
                              min={field === "age" ? 2 : undefined}
                              max={field === "age" ? 12 : undefined}
                              value={profileDraft[field]}
                              onChange={(event) => setProfileDraft((current) => current ? {
                                ...current,
                                [field]: field === "age" ? Number(event.target.value) : event.target.value,
                              } : current)}
                            />
                          </label>
                        ))}
                        <div className="flex gap-3 sm:col-span-2">
                          <BigButton type="submit">Save changes</BigButton>
                          <BigButton type="button" variant="ghost" onClick={() => { setEditingProfileId(null); setProfileDraft(null); }}>Cancel</BigButton>
                        </div>
                      </form>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="mb-6 flex justify-center gap-2">
            {steps.map((_, i) => (
              <span
                key={i}
                className={`h-3 rounded-full transition-all ${i === step ? "w-10 bg-primary" : i < step ? "w-3 bg-primary/60" : "w-3 bg-muted"}`}
              />
            ))}
          </div>
          <section
            key={step}
            className="rounded-3xl border-4 border-card bg-card/90 p-8 text-center shadow-soft backdrop-blur animate-pop md:p-10"
          >
            <div className="mb-3 text-6xl">{s.emoji}</div>
            <h2 className="mb-8 text-3xl font-bold md:text-4xl">{s.title}</h2>
            {s.body}
            <div className="mt-10 flex flex-wrap justify-between gap-4">
              <BigButton
                variant="ghost"
                disabled={step === 0}
                onClick={() => setStep(step - 1)}
              >
                ← Back
              </BigButton>
              {last ? (
                <div className="flex flex-wrap gap-3">
                  <BigButton variant="ghost" onClick={saveCurrentProfile}>
                    💾 {activeProfileId ? "Update account" : "Save account"}
                  </BigButton>
                  <BigButton onClick={() => generate()}>✨ Make the story!</BigButton>
                </div>
              ) : (
                <BigButton disabled={!s.ok} onClick={() => setStep(step + 1)}>
                  Next →
                </BigButton>
              )}
            </div>
          </section>
          <p className="mt-4 text-center text-muted-foreground">
            Step {step + 1} of {steps.length}
          </p>
        </main>
      )}
    </div>
  );
}

function CaregiverReview({
  result,
  childName,
  language,
  onApprove,
  onRegenerate,
}: {
  result: StoryResult;
  childName: string;
  language: string;
  onApprove: () => void;
  onRegenerate: () => void;
}) {
  const safety = result.checks.find((check) => check.label === "Safety");
  const canApprove = safety?.passed === true;

  return (
    <main className="mx-auto max-w-3xl space-y-6 animate-pop">
      <section className="rounded-3xl border-4 border-primary/30 bg-card p-6 text-center shadow-soft md:p-8">
        <p className="text-sm font-semibold uppercase tracking-widest text-muted-foreground">Caregiver review</p>
        <h2 className="mt-2 text-3xl font-bold">Please review this story for {childName}</h2>
        <p className="mt-2 text-muted-foreground">Read the story and automated checks before sharing it with your child.</p>
        {result.usedFallback && (
          <p role="status" className="mt-3 text-sm text-muted-foreground">
            A gentle ready-made story is being used while the story service is unavailable.
          </p>
        )}
      </section>
      <article className="rounded-3xl border-4 border-primary/30 bg-paper p-8 shadow-soft md:p-12">
        <h3 className="mb-6 text-center text-3xl font-bold text-primary">{result.title}</h3>
        <div className="space-y-4 text-lg leading-relaxed" dir="auto">
          {result.paragraphs.map((paragraph, index) => <p key={index}>{paragraph}</p>)}
        </div>
      </article>
      <section className="rounded-3xl bg-card p-6 shadow-soft">
        <h3 className="mb-2 text-center text-xl font-bold">Listen to the story</h3>
        <p className="mb-4 text-center text-sm text-muted-foreground">Preview the audio before approving the story.</p>
        <StoryReaderControls paragraphs={result.paragraphs} language={language} />
      </section>
      {!canApprove && (
        <p role="alert" className="rounded-xl bg-destructive/10 p-4 text-center font-semibold text-destructive">
          The story did not pass its safety check, so it cannot be approved. Generate another story.
        </p>
      )}
      <div className="flex flex-wrap justify-center gap-4 pb-8">
        <BigButton onClick={onApprove} disabled={!canApprove}>✅ Approve for child</BigButton>
        <BigButton variant="ghost" onClick={onRegenerate}>🔄 Generate another story</BigButton>
      </div>
    </main>
  );
}

function StoryReaderControls({
  paragraphs,
  language,
}: {
  paragraphs: string[];
  language: string;
}) {
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [hasSpeech, setHasSpeech] = useState(false);
  const [voice, setVoice] = useState<VoiceGender>("girl");
  const [voiceMessage, setVoiceMessage] = useState("");
  const [deviceVoices, setDeviceVoices] = useState<SpeechSynthesisVoice[]>([]);
  const paragraphQueue = useRef<string[]>([]);
  const selectedVoice = useRef<SpeechSynthesisVoice | null>(null);

  useEffect(() => {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
    const synthesis = window.speechSynthesis;
    const updateVoices = () => setDeviceVoices(synthesis.getVoices());
    updateVoices();
    synthesis.addEventListener("voiceschanged", updateVoices);
    return () => {
      synthesis.cancel();
      synthesis.removeEventListener("voiceschanged", updateVoices);
    };
  }, []);

  const speakParagraph = (index: number, useDeviceDefault = false) => {
    const text = paragraphQueue.current[index];
    if (!text || (!selectedVoice.current && !useDeviceDefault)) {
      setIsSpeaking(false);
      setHasSpeech(false);
      return;
    }
    const utterance = new SpeechSynthesisUtterance(text);
    const currentVoice = selectedVoice.current;
    if (!useDeviceDefault && currentVoice) utterance.voice = currentVoice;
    utterance.lang = useDeviceDefault
      ? voiceLanguageTag(language)
      : currentVoice?.lang ?? voiceLanguageTag(language);
    utterance.rate = 0.88;
    utterance.pitch = 1.03;
    utterance.volume = 1;
    utterance.onstart = () => {
      setIsSpeaking(true);
      setVoiceMessage(useDeviceDefault ? "Using your device's default voice." : "");
    };
    utterance.onend = () => speakParagraph(index + 1, useDeviceDefault);
    utterance.onerror = (event) => {
      if (event.error === "canceled" || event.error === "interrupted") {
        setIsSpeaking(false);
        return;
      }
      if (!useDeviceDefault) {
        setVoiceMessage(`The selected ${language} voice failed. Trying your device's default voice…`);
        selectedVoice.current = null;
        window.speechSynthesis.cancel();
        speakParagraph(index, true);
        return;
      }
      setIsSpeaking(false);
      setHasSpeech(false);
      setVoiceMessage(`Your device's speech service could not read this ${language} story. Try refreshing the page or using a different browser.`);
    };
    window.speechSynthesis.speak(utterance);
  };

  const readAloud = () => {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) {
      setVoiceMessage("Read aloud is not supported by this browser.");
      return;
    }
    const synthesis = window.speechSynthesis;
    if (synthesis.speaking && !synthesis.paused) {
      synthesis.pause();
      setIsSpeaking(false);
      return;
    }
    if (synthesis.paused) {
      synthesis.resume();
      setIsSpeaking(true);
      return;
    }

    const availableVoices = [...new Map(
      [...deviceVoices, ...synthesis.getVoices()].map((item) => [item.voiceURI, item]),
    ).values()];
    const chosenVoice = chooseDeviceVoice(availableVoices, language, voice);
    if (!chosenVoice) {
      const hasLanguageVoice = availableVoices.some((item) => item.lang.toLowerCase().startsWith(voiceLanguagePrefix(language)));
      setVoiceMessage(hasLanguageVoice
        ? `A ${voice} voice could not be selected for ${language}. Add another ${language} voice in device settings.`
        : `No ${language} voice is installed. Add a ${language} speech voice in device settings, then reload this page.`);
      return;
    }
    selectedVoice.current = chosenVoice;
    paragraphQueue.current = paragraphs;
    setHasSpeech(true);
    synthesis.cancel();
    setVoiceMessage("");
    speakParagraph(0);
    setIsSpeaking(true);
    setHasSpeech(true);
  };

  const stopReading = () => {
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      window.speechSynthesis.cancel();
    }
    paragraphQueue.current = [];
    setIsSpeaking(false);
    setHasSpeech(false);
  };

  return (
    <>
      <div className="flex flex-wrap justify-center gap-4">
        <BigButton variant={voice === "girl" ? "primary" : "ghost"} onClick={() => { stopReading(); setVoice("girl"); }}>👧 Girl voice</BigButton>
        <BigButton variant={voice === "boy" ? "primary" : "ghost"} onClick={() => { stopReading(); setVoice("boy"); }}>👦 Boy voice</BigButton>
      </div>
      <div className="mt-4 flex justify-center gap-4">
        <BigButton onClick={readAloud}>{isSpeaking ? "⏸️ Pause" : "🔊 Read story aloud"}</BigButton>
        {hasSpeech && <BigButton variant="ghost" onClick={stopReading}>Stop</BigButton>}
      </div>
      <p className="mt-3 text-center text-xs text-muted-foreground">Natural device voice · voice availability depends on your device language settings</p>
      {voiceMessage && <p role="status" className="mx-auto mt-3 max-w-xl rounded-xl bg-muted p-3 text-center text-sm">{voiceMessage}</p>}
    </>
  );
}

function StoryView({
  result,
  name,
  language,
  animal,
  onRestart,
}: {
  result: StoryResult;
  name: string;
  language: string;
  animal: string;
  onRestart: () => void;
}) {
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [hasSpeech, setHasSpeech] = useState(false);
  const [voice, setVoice] = useState<VoiceGender>("girl");
  const [voiceMessage, setVoiceMessage] = useState("");
  const [deviceVoices, setDeviceVoices] = useState<SpeechSynthesisVoice[]>([]);
  const paragraphQueue = useRef<string[]>([]);
  const selectedVoice = useRef<SpeechSynthesisVoice | null>(null);

  useEffect(() => {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
    const synthesis = window.speechSynthesis;
    const updateVoices = () => setDeviceVoices(synthesis.getVoices());
    updateVoices();
    synthesis.addEventListener("voiceschanged", updateVoices);
    return () => {
      synthesis.cancel();
      synthesis.removeEventListener("voiceschanged", updateVoices);
    };
  }, []);

  const speakParagraph = (index: number, useDeviceDefault = false) => {
    const text = paragraphQueue.current[index];
    if (!text || (!selectedVoice.current && !useDeviceDefault)) {
      setIsSpeaking(false);
      setHasSpeech(false);
      return;
    }
    const utterance = new SpeechSynthesisUtterance(text);
    const currentVoice = selectedVoice.current;
    if (!useDeviceDefault && currentVoice) utterance.voice = currentVoice;
    utterance.lang = useDeviceDefault
      ? voiceLanguageTag(language)
      : currentVoice?.lang ?? voiceLanguageTag(language);
    utterance.rate = 0.88;
    utterance.pitch = 1.03;
    utterance.volume = 1;
    utterance.onstart = () => {
      setIsSpeaking(true);
      setVoiceMessage(useDeviceDefault ? "Using your device's default voice." : "");
    };
    utterance.onend = () => speakParagraph(index + 1, useDeviceDefault);
    utterance.onerror = (event) => {
      if (event.error === "canceled" || event.error === "interrupted") {
        setIsSpeaking(false);
        return;
      }
      if (!useDeviceDefault) {
        setVoiceMessage(`The selected ${language} voice failed. Trying your device's default voice…`);
        selectedVoice.current = null;
        window.speechSynthesis.cancel();
        speakParagraph(index, true);
        return;
      }
      setIsSpeaking(false);
      setHasSpeech(false);
      setVoiceMessage(`Your device's speech service could not read this ${language} story. Try refreshing the page or using a different browser.`);
    };
    window.speechSynthesis.speak(utterance);
  };

  const readAloud = () => {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) {
      setVoiceMessage("Read aloud is not supported by this browser.");
      return;
    }
    const synthesis = window.speechSynthesis;
    if (synthesis.speaking && !synthesis.paused) {
      synthesis.pause();
      setIsSpeaking(false);
      return;
    }
    if (synthesis.paused) {
      synthesis.resume();
      setIsSpeaking(true);
      return;
    }

    const availableVoices = [...new Map(
      [...deviceVoices, ...synthesis.getVoices()].map((item) => [item.voiceURI, item]),
    ).values()];
    const chosenVoice = chooseDeviceVoice(availableVoices, language, voice);
    if (!chosenVoice) {
      const hasLanguageVoice = availableVoices.some((item) => item.lang.toLowerCase().startsWith(voiceLanguagePrefix(language)));
      setVoiceMessage(hasLanguageVoice
        ? `A ${voice} voice could not be selected for ${language}. Add another ${language} voice in device settings.`
        : `No ${language} voice is installed. Add a ${language} speech voice in device settings, then reload this page.`);
      return;
    }
    selectedVoice.current = chosenVoice;
    paragraphQueue.current = result.paragraphs;
    setHasSpeech(true);
    synthesis.cancel();
    setVoiceMessage("");
    speakParagraph(0);
    setIsSpeaking(true);
    setHasSpeech(true);
  };

  const stopReading = () => {
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      window.speechSynthesis.cancel();
    }
    paragraphQueue.current = [];
    setIsSpeaking(false);
    setHasSpeech(false);
  };

  return (
    <main className="mx-auto max-w-3xl space-y-8 animate-pop">
      <article className="relative rounded-3xl border-8 border-primary/40 bg-paper p-8 shadow-soft md:p-14">
        <div className="absolute -top-8 left-1/2 -translate-x-1/2 text-6xl">
          {ANIMALS[animal]?.emoji ?? "📖"}
        </div>
        <p className="mt-4 text-center font-semibold uppercase tracking-widest text-muted-foreground">
          A story for {name}
        </p>
        {result.usedFallback && (
          <p role="status" className="mt-2 text-center text-sm text-muted-foreground">
            A gentle ready-made story is being used while the story service is unavailable.
          </p>
        )}
        <h2 className="mb-8 text-center text-4xl font-bold text-primary md:text-5xl">
          {result.title}
        </h2>
        <div
          className="space-y-5 font-story text-xl leading-relaxed md:text-2xl"
          dir="auto"
        >
          {result.paragraphs.map((p, i) => (
            <p
              key={i}
              className={
                i === 0
                  ? "first-letter:float-left first-letter:mr-2 first-letter:font-display first-letter:text-6xl first-letter:text-primary"
                  : ""
              }
            >
              {p}
            </p>
          ))}
        </div>
        <p className="mt-10 text-center font-display text-2xl text-primary">
          ✦ The End ✦
        </p>
      </article>

      <div className="flex justify-center gap-4">
        <BigButton variant={voice === "girl" ? "primary" : "ghost"} onClick={() => { stopReading(); setVoice("girl"); }}>
          👧 Girl voice
        </BigButton>
        <BigButton variant={voice === "boy" ? "primary" : "ghost"} onClick={() => { stopReading(); setVoice("boy"); }}>
          👦 Boy voice
        </BigButton>
      </div>
      <div className="flex justify-center gap-4">
        <BigButton onClick={readAloud}>
          {isSpeaking ? "⏸️ Pause" : "🔊 Read story aloud"}
        </BigButton>
        {hasSpeech && <BigButton variant="ghost" onClick={stopReading}>Stop</BigButton>}
      </div>
      <p className="text-center text-xs text-muted-foreground">Natural device voice · voice availability depends on your device language settings</p>
      {voiceMessage && <p role="status" className="mx-auto max-w-xl rounded-xl bg-muted p-3 text-center text-sm">{voiceMessage}</p>}

      <div className="flex justify-center gap-4 pb-12">
        <BigButton variant="ghost" onClick={() => window.print()}>
          🖨️ Print
        </BigButton>
        <BigButton onClick={onRestart}>🌈 New story</BigButton>
      </div>
    </main>
  );
}
