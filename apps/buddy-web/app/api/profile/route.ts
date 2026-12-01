import { requireUser } from "@/lib/auth";
import type { PushbackLevel } from "@buddy/server/memory-client";
import { createBuddyMemoryClientFromEnv } from "@buddy/server/memory-client";
import { NextResponse } from "next/server";

export async function GET() {
  const user = await requireUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const client = createBuddyMemoryClientFromEnv();
  const profile = await client.getOrCreateProfile(user.id);
  return NextResponse.json({ profile });
}

export async function PATCH(request: Request) {
  const user = await requireUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const body = (await request.json()) as { pushback_level?: PushbackLevel };
  if (
    body.pushback_level !== "gentle" &&
    body.pushback_level !== "standard" &&
    body.pushback_level !== "tough"
  ) {
    return NextResponse.json({ error: "Invalid pushback_level" }, { status: 400 });
  }
  const client = createBuddyMemoryClientFromEnv();
  const profile = await client.updatePushbackLevel(
    user.id,
    body.pushback_level,
  );
  return NextResponse.json({ profile });
}