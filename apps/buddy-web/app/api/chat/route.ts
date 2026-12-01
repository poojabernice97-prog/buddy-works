import { requireUser } from "@/lib/auth";
import { runBuddyChat, type ChatMessage } from "@/lib/buddy/chat";
import type { PushbackLevel } from "@buddy/server/memory-client";
import { createBuddyMemoryClientFromEnv } from "@buddy/server/memory-client";
import { NextResponse } from "next/server";

function parsePushbackLevel(value: unknown): PushbackLevel {
  if (value === "gentle" || value === "standard" || value === "tough") {
    return value;
  }
  return "standard";
}

export async function POST(request: Request) {
  const user = await requireUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  let body: { messages?: ChatMessage[]; pushbackLevel?: PushbackLevel };
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const messages = body.messages ?? [];
  const pushbackLevel = parsePushbackLevel(body.pushbackLevel);

  const client = createBuddyMemoryClientFromEnv();
  await client.updatePushbackLevel(user.id, pushbackLevel);

  try {
    const reply = await runBuddyChat(user.id, messages, pushbackLevel);
    return NextResponse.json({ message: { role: "assistant", content: reply } });
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    return NextResponse.json({ error: message }, { status: 500 });
  }
}