import { BUDDY_MEMORY_TOOLS } from "@buddy/server/memory-tools";
import type OpenAI from "openai";

export function buddyToolsForOpenAI(): OpenAI.Chat.Completions.ChatCompletionTool[] {
  return BUDDY_MEMORY_TOOLS.map((tool) => ({
    type: "function" as const,
    function: {
      name: tool.name,
      description: tool.description,
      parameters: tool.inputSchema,
    },
  }));
}