import { apiErrorMessage } from "@/lib/api-errors";
import { requireUser } from "@/lib/auth";
import { createBuddyMemoryClientFromEnv } from "@buddy/server/memory-client";
import { NextResponse } from "next/server";

export async function GET() {
  const user = await requireUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const client = createBuddyMemoryClientFromEnv();
    const projects = await client.listProjects(user.id);
    const raidByProject: Record<string, unknown[]> = {};
    const decisionsByProject: Record<string, unknown[]> = {};

    for (const project of projects) {
      raidByProject[project.id] = await client.listRaidItems(
        user.id,
        project.id,
      );
      decisionsByProject[project.id] = await client.listDecisions(
        user.id,
        project.id,
      );
    }

    const profile = await client.getOrCreateProfile(user.id);

    return NextResponse.json({
      profile,
      projects,
      raidByProject,
      decisionsByProject,
    } as const);
  } catch (error) {
    return NextResponse.json(
      { error: apiErrorMessage(error) },
      { status: 500 },
    );
  }
}