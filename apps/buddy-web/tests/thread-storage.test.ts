import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  createThread,
  migrateMainCanvasMessagesToBuddy,
  startNewChatThread,
  type BotChatsState,
} from "../lib/thread-storage";

function emptyChats(): BotChatsState {
  return {
    buddy: { threads: [], activeThreadId: null },
    hermes: { threads: [], activeThreadId: null },
    athena: { threads: [], activeThreadId: null },
    hercules: { threads: [], activeThreadId: null },
  };
}

describe("thread storage", () => {
  it("creates a new thread with stable shape", () => {
    const t = createThread();
    assert.equal(t.title, "New chat");
    assert.equal(t.messages.length, 0);
    assert.match(t.id, /^t_/);
  });

  it("startNewChatThread prepends thread and sets active id", () => {
    const prev = {
      threads: [createThread()],
      activeThreadId: null as string | null,
    };
    const next = startNewChatThread(prev);
    assert.equal(next.threads.length, 2);
    assert.equal(next.activeThreadId, next.threads[0]?.id);
    assert.equal(next.threads[0]?.messages.length, 0);
  });

  it("migrates legacy main canvas messages into buddy threads once", () => {
    const chats = emptyChats();
    const main = {
      coworkerId: "buddy" as const,
      messages: [{ role: "user" as const, content: "Hello portfolio" }],
    };
    const first = migrateMainCanvasMessagesToBuddy(chats, main);
    assert.equal(first.main.messages.length, 0);
    assert.equal(first.chats.buddy.threads.length, 1);
    assert.equal(first.chats.buddy.threads[0]?.messages[0]?.content, "Hello portfolio");

    const second = migrateMainCanvasMessagesToBuddy(first.chats, main);
    assert.equal(second.chats.buddy.threads.length, 1);
  });
});