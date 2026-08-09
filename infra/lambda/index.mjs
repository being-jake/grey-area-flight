import { DynamoDBClient, PutItemCommand, QueryCommand } from "@aws-sdk/client-dynamodb";

const db = new DynamoDBClient({});
const tableName = process.env.SCORES_TABLE;
const cors = {
  "access-control-allow-origin": "*",
  "access-control-allow-methods": "GET,POST,OPTIONS",
  "access-control-allow-headers": "content-type",
  "cache-control": "no-store",
  "content-type": "application/json; charset=utf-8",
};

const response = (statusCode, body) => ({ statusCode, headers: cors, body: JSON.stringify(body) });
const clean = (value, length) => String(value ?? "").replace(/[^a-zA-Z0-9 _.-]/g, "").trim().slice(0, length);
const validDay = (value) => /^\d{4}-\d{2}-\d{2}$/.test(value);

async function leaderboard(day) {
  const result = await db.send(new QueryCommand({
    TableName: tableName,
    KeyConditionExpression: "#day = :day",
    ExpressionAttributeNames: { "#day": "day" },
    ExpressionAttributeValues: { ":day": { S: day } },
    ProjectionExpression: "handle, score, updated_at",
    Limit: 100,
  }));
  return (result.Items ?? [])
    .map((item) => ({ handle: item.handle?.S ?? "anonymous", score: Number(item.score?.N ?? 0), updated_at: item.updated_at?.S ?? "" }))
    .sort((a, b) => b.score - a.score || a.updated_at.localeCompare(b.updated_at))
    .slice(0, 10);
}

export async function handler(event) {
  if (event.requestContext?.http?.method === "OPTIONS") return { statusCode: 204, headers: cors, body: "" };
  const method = event.requestContext?.http?.method;
  if (method === "GET") {
    const day = event.queryStringParameters?.day ?? "";
    if (!validDay(day)) return response(400, { error: "invalid day" });
    return response(200, { scores: await leaderboard(day) });
  }
  if (method === "POST") {
    let payload;
    try { payload = JSON.parse(event.body ?? "{}"); } catch { return response(400, { error: "invalid json" }); }
    const day = clean(payload.day, 10);
    const playerId = clean(payload.playerId, 48);
    const handle = clean(payload.handle, 18) || "anonymous";
    const score = Number(payload.score);
    if (!validDay(day) || playerId.length < 8 || !Number.isInteger(score) || score < 0 || score > 9999) {
      return response(400, { error: "invalid score" });
    }
    try {
      await db.send(new PutItemCommand({
        TableName: tableName,
        Item: {
          day: { S: day }, player_id: { S: playerId }, handle: { S: handle }, score: { N: String(score) }, updated_at: { S: new Date().toISOString() },
        },
        ConditionExpression: "attribute_not_exists(score) OR :score > score",
        ExpressionAttributeValues: { ":score": { N: String(score) } },
      }));
    } catch (error) {
      if (error?.name !== "ConditionalCheckFailedException") throw error;
    }
    return response(200, { scores: await leaderboard(day) });
  }
  return response(405, { error: "method not allowed" });
}
