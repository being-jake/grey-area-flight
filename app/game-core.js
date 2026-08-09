const DAY_MS = 86_400_000;

export function utcDay(date = new Date()) {
  return date.toISOString().slice(0, 10);
}

export function dayNumber(day) {
  return Math.floor((Date.parse(`${day}T00:00:00Z`) - Date.parse("2026-01-01T00:00:00Z")) / DAY_MS) + 1;
}

export function hashSeed(value) {
  let hash = 2166136261;
  for (let index = 0; index < value.length; index += 1) {
    hash ^= value.charCodeAt(index);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

export function seededRandom(seed) {
  let state = seed >>> 0;
  return () => {
    state += 0x6d2b79f5;
    let result = state;
    result = Math.imul(result ^ (result >>> 15), result | 1);
    result ^= result + Math.imul(result ^ (result >>> 7), result | 61);
    return ((result ^ (result >>> 14)) >>> 0) / 4294967296;
  };
}

export function dailyCourse(day, count = 160) {
  const random = seededRandom(hashSeed(`grey-area-flight:${day}:v2`));
  return Array.from({ length: count }, (_, index) => ({
    gapY: (random() - 0.5) * 3.8,
    opinionIndex: Math.floor(random() * 6),
    judgeIndex: Math.floor(random() * 5),
    wobble: random() * Math.PI * 2,
    index,
  }));
}

export function cleanHandle(value) {
  return value.replace(/[^a-zA-Z0-9 _.-]/g, "").trim().slice(0, 18) || "anonymous";
}

export function parseChallenge(search) {
  const params = new URLSearchParams(search);
  const day = params.get("day");
  const target = Number(params.get("target"));
  const by = cleanHandle(params.get("by") || "anonymous");
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day || "") || !Number.isInteger(target) || target < 1 || target > 9999) {
    return null;
  }
  return { day, target, by };
}

export function challengeUrl(origin, day, score, handle) {
  const params = new URLSearchParams({ day, target: String(score), by: cleanHandle(handle) });
  return `${origin}/?${params.toString()}`;
}
