import { apiErrorMessage } from "@/lib/api-errors";
import { requireUser } from "@/lib/auth";
import type { PushbackLevel } from "@buddy/server/memory-client";
import { createBuddyMemoryClientFromEnv } from "@buddy/server/memory-client";
import { NextResponse } from "next/server";

export async function GET() {
  const user = await requireUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  try {
    const client = createBuddyMemoryClientFromEnv();
    const profile = await client.getOrCreateProfile(user.id);
    return NextResponse.json({ profile });
  } catch (error) {
    return NextResponse.json(
      { error: apiErrorMessage(error) },
      { status: 500 },
    );
  }
}

export async function PATCH(request: Request) {
  const user = await requireUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  let body: { pushback_level?: PushbackLevel };
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }
  if (
    body.pushback_level !== "gentle" &&
    body.pushback_level !== "standard" &&
    body.pushback_level !== "tough"
  ) {
    return NextResponse.json(
      { error: "pushback_level must be gentle, standard, or tough." },
      { status: 400 },
    );
  }
  try {
    const client = createBuddyMemoryClientFromEnv();
    const profile = await client.updatePushbackLevel(
      user.id,
      body.pushback_level,
    );
    return NextResponse.json({ profile });
  } catch (error) {
    return NextResponse.json(
      { error: apiErrorMessage(error) },
      { status: 500 },
    );
  }
}