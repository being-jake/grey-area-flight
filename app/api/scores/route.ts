import { env } from "cloudflare:workers";

const schemaSql = `CREATE TABLE IF NOT EXISTS scores (
  day TEXT NOT NULL,
  player_id TEXT NOT NULL,
  handle TEXT NOT NULL,
  score INTEGER NOT NULL,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (day, player_id)
)`;

const indexSql = `CREATE INDEX IF NOT EXISTS idx_scores_day_score
ON scores(day, score DESC, updated_at ASC)`;

type ScoreRow = { handle: string; score: number; updated_at: string };

function validDay(value: string) {
  return /^\d{4}-\d{2}-\d{2}$/.test(value);
}

function clean(value: unknown, length: number) {
  return String(value ?? "").replace(/[^a-zA-Z0-9 _.-]/g, "").trim().slice(0, length);
}

async function ensureSchema() {
  await env.DB.batch([
    env.DB.prepare(schemaSql),
    env.DB.prepare(indexSql),
  ]);
}

export async function GET(request: Request) {
  const day = new URL(request.url).searchParams.get("day") ?? "";
  if (!validDay(day)) return Response.json({ error: "invalid day" }, { status: 400 });
  await ensureSchema();
  const result = await env.DB.prepare(
    "SELECT handle, score, updated_at FROM scores WHERE day = ? ORDER BY score DESC, updated_at ASC LIMIT 10",
  ).bind(day).all<ScoreRow>();
  return Response.json({ scores: result.results ?? [] }, { headers: { "cache-control": "no-store" } });
}

export async function POST(request: Request) {
  const payload = await request.json() as Record<string, unknown>;
  const day = clean(payload.day, 10);
  const playerId = clean(payload.playerId, 48);
  const handle = clean(payload.handle, 18) || "anonymous";
  const score = Number(payload.score);
  if (!validDay(day) || playerId.length < 8 || !Number.isInteger(score) || score < 0 || score > 9999) {
    return Response.json({ error: "invalid score" }, { status: 400 });
  }
  await ensureSchema();
  await env.DB.prepare(`INSERT INTO scores (day, player_id, handle, score)
    VALUES (?, ?, ?, ?)
    ON CONFLICT(day, player_id) DO UPDATE SET
      handle = excluded.handle,
      score = MAX(scores.score, excluded.score),
      updated_at = CASE WHEN excluded.score > scores.score THEN CURRENT_TIMESTAMP ELSE scores.updated_at END`)
    .bind(day, playerId, handle, score).run();
  return GET(new Request(`${new URL(request.url).origin}/api/scores?day=${encodeURIComponent(day)}`));
}
