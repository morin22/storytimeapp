import { ANIMALS, MORALS, SETTINGS } from "@/lib/theme";

const SPOTS = [
  [6, 12],
  [88, 8],
  [14, 70],
  [92, 55],
  [48, 4],
  [75, 82],
  [4, 40],
  [60, 92],
  [30, 88],
  [96, 30],
];

export function ThemeScene({
  animal,
  setting,
  moral,
}: {
  animal: string;
  setting: string;
  moral: string;
}) {
  const a = ANIMALS[animal];
  const icons = [...(SETTINGS[setting] ?? []), ...(MORALS[moral] ?? [])];
  return (
    <div
      aria-hidden
      className="pointer-events-none fixed inset-0 -z-10 overflow-hidden"
    >
      {icons.map((icon, i) => {
        const [x, y] = SPOTS[i % SPOTS.length]!;
        return (
          <span
            key={`${setting}-${moral}-${i}`}
            className={`absolute text-4xl opacity-70 md:text-5xl ${i % 2 ? "animate-twinkle" : "animate-float"}`}
            style={{
              left: `${x}%`,
              top: `${y}%`,
              animationDelay: `${i * 0.4}s`,
            }}
          >
            {icon}
          </span>
        );
      })}
      {a && (
        <>
          <div className="absolute bottom-6 left-0 flex w-full justify-around opacity-30">
            {Array.from({ length: 10 }).map((_, i) => (
              <span
                key={i}
                className="text-2xl"
                style={{
                  transform: `translateY(${i % 2 ? -10 : 6}px) rotate(${i % 2 ? 20 : -20}deg)`,
                }}
              >
                {a.trail}
              </span>
            ))}
          </div>
          <span
            key={animal}
            className="animate-walk absolute bottom-10 text-6xl"
          >
            <span
              className="inline-block animate-wiggle"
              style={{ transform: "scaleX(-1)" }}
            >
              {a.emoji}
            </span>
          </span>
        </>
      )}
    </div>
  );
}
