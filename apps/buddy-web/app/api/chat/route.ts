import { apiErrorMessage } from "@/lib/api-errors";
import { requireUser } from "@/lib/auth";
import {
  parseCoworkerId,
  runBuddyChat,
  type ChatMessage,
} from "@/lib/buddy/chat";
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

  let body: {
    messages?: ChatMessage[];
    pushbackLevel?: PushbackLevel;
    coworkerId?: string;
  };
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const messages = body.messages ?? [];
  if (messages.length === 0) {
    return NextResponse.json(
      { error: "At least one message is required." },
      { status: 400 },
    );
  }
  const pushbackLevel = parsePushbackLevel(body.pushbackLevel);
  const coworkerId = parseCoworkerId(body.coworkerId);

  try {
    const client = createBuddyMemoryClientFromEnv();
    await client.getOrCreateProfile(user.id);
    if (body.pushbackLevel !== undefined) {
      await client.updatePushbackLevel(user.id, pushbackLevel);
    }

    const reply = await runBuddyChat(
      user.id,
      messages,
      pushbackLevel,
      coworkerId,
    );
    return NextResponse.json({
      message: { role: "assistant", content: reply },
      coworkerId,
    });
  } catch (error) {
    return NextResponse.json(
      { error: apiErrorMessage(error) },
      { status: 500 },
    );
  }
}