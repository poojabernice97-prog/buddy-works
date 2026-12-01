import { runMorningCheckIn } from "@/lib/buddy/chat";
import { createBuddyMemoryClientFromEnv } from "@buddy/server/memory-client";
import { morningRoutineDefaults } from "@buddy/lib/routine/morning-routine-template";
import { NextResponse } from "next/server";

function authorized(request: Request): boolean {
  const secret = process.env.CRON_SECRET?.trim();
  if (!secret) return false;
  const auth = request.headers.get("authorization");
  if (auth === `Bearer ${secret}`) return true;
  const cronHeader = request.headers.get("x-vercel-cron");
  if (cronHeader === "1" && auth === `Bearer ${secret}`) return true;
  return auth === `Bearer ${secret}`;
}

export async function GET(request: Request) {
  if (!authorized(request)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const client = createBuddyMemoryClientFromEnv();
  let ownerIds: string[];
  try {
    ownerIds = await client.listProfileOwnerIds();
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    return NextResponse.json({ error: message }, { status: 500 });
  }

  const results: { owner_id: string; ok: boolean; error?: string }[] = [];

  for (const ownerId of ownerIds) {
    try {
      const content = await runMorningCheckIn(ownerId);
      await client.appendPrivateThought(
        ownerId,
        `[${morningRoutineDefaults.title} @ ${new Date().toISOString()}]\n${content}`,
        null,
      );
      results.push({ owner_id: ownerId, ok: true });
    } catch (error) {
      results.push({
        owner_id: ownerId,
        ok: false,
        error: error instanceof Error ? error.message : String(error),
      });
    }
  }

  return NextResponse.json({
    routine: morningRoutineDefaults.title,
    cron: morningRoutineDefaults.cron,
    processed: results.length,
    results,
  });
}