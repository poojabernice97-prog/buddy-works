import type { PushbackLevel } from "@buddy/server/memory-client";
import { formatPushbackPreflight } from "@buddy/server/preflight";
import { BUDDY_SYSTEM_PROMPT } from "@/lib/buddy/persona";
import { buddyToolsForOpenAI } from "@/lib/buddy/openai-tools";
import { createBuddyMemoryClientFromEnv } from "@buddy/server/memory-client";
import { callBuddyMemoryTool } from "@buddy/server/tool-handlers";
import OpenAI from "openai";

const MAX_TOOL_ROUNDS = 5;

export type ChatMessage = {
  role: "user" | "assistant" | "system";
  content: string;
};

function openaiModel(): string {
  return process.env.OPENAI_MODEL?.trim() || "gpt-4o-mini";
}

function systemPrompt(
  pushbackLevel: PushbackLevel,
  latestUserMessage: string,
): string {
  const preflight = formatPushbackPreflight(latestUserMessage, pushbackLevel);
  const parts = [BUDDY_SYSTEM_PROMPT, `Current pushback level: ${pushbackLevel}.`];
  if (preflight) {
    parts.push(`<buddy_pushback>\n${preflight}\n</buddy_pushback>`);
  }
  return parts.join("\n\n");
}

export async function runBuddyChat(
  ownerId: string,
  messages: ChatMessage[],
  pushbackLevel: PushbackLevel,
): Promise<string> {
  const apiKey = process.env.OPENAI_API_KEY?.trim();
  if (!apiKey) {
    throw new Error("OPENAI_API_KEY is not set.");
  }

  const client = createBuddyMemoryClientFromEnv();
  await client.getOrCreateProfile(ownerId);

  const openai = new OpenAI({ apiKey });
  const tools = buddyToolsForOpenAI();

  const latestUser =
    [...messages].reverse().find((m) => m.role === "user")?.content ?? "";

  const conversation: OpenAI.Chat.Completions.ChatCompletionMessageParam[] = [
    { role: "system", content: systemPrompt(pushbackLevel, latestUser) },
    ...messages.map((m) => ({
      role: m.role as "user" | "assistant" | "system",
      content: m.content,
    })),
  ];

  for (let round = 0; round < MAX_TOOL_ROUNDS; round++) {
    const completion = await openai.chat.completions.create({
      model: openaiModel(),
      messages: conversation,
      tools,
      tool_choice: "auto",
    });

    const choice = completion.choices[0]?.message;
    if (!choice) {
      throw new Error("OpenAI returned no message.");
    }

    if (!choice.tool_calls?.length) {
      return choice.content?.trim() || "(No response.)";
    }

    conversation.push({
      role: "assistant",
      content: choice.content ?? null,
      tool_calls: choice.tool_calls,
    });

    for (const toolCall of choice.tool_calls) {
      if (toolCall.type !== "function") continue;
      let args: Record<string, unknown> = {};
      try {
        args = JSON.parse(toolCall.function.arguments || "{}") as Record<
          string,
          unknown
        >;
      } catch {
        args = {};
      }
      const result = await callBuddyMemoryTool(
        client,
        ownerId,
        toolCall.function.name,
        args,
      );
      conversation.push({
        role: "tool",
        tool_call_id: toolCall.id,
        content: result.text,
      });
    }
  }

  throw new Error("Buddy hit the tool-call round limit. Try a simpler message.");
}

export async function runMorningCheckIn(ownerId: string): Promise<string> {
  const { morningRoutineInstructionFor } = await import(
    "@buddy/server/openbot-wiring"
  );
  const client = createBuddyMemoryClientFromEnv();
  const profile = await client.getOrCreateProfile(ownerId);
  const instruction = await morningRoutineInstructionFor(ownerId);
  return runBuddyChat(
    ownerId,
    [{ role: "user", content: instruction }],
    profile.pushback_level,
  );
}