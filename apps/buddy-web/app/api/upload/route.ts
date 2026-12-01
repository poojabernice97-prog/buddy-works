import { requireUser } from "@/lib/auth";
import { createBuddyMemoryClientFromEnv } from "@buddy/server/memory-client";
import { uploadTranscriptBytes } from "@buddy/server/upload";
import { NextResponse } from "next/server";

const ALLOWED_EXT = new Set([".txt", ".md", ".csv", ".json"]);

function isAllowedFilename(name: string): boolean {
  const lower = name.toLowerCase();
  for (const ext of ALLOWED_EXT) {
    if (lower.endsWith(ext)) return true;
  }
  return false;
}

export async function POST(request: Request) {
  const user = await requireUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const form = await request.formData();
  const file = form.get("file");
  const label =
    typeof form.get("label") === "string" && form.get("label") !== ""
      ? String(form.get("label"))
      : "upload";

  if (!(file instanceof File)) {
    return NextResponse.json({ error: "file is required" }, { status: 400 });
  }

  if (!isAllowedFilename(file.name)) {
    return NextResponse.json(
      { error: "Allowed types: .txt, .md, .csv, .json" },
      { status: 400 },
    );
  }

  const bytes = Buffer.from(await file.arrayBuffer());
  const client = createBuddyMemoryClientFromEnv();

  try {
    const recorded = await uploadTranscriptBytes(
      client,
      user.id,
      label,
      file.name,
      bytes,
    );
    return NextResponse.json({ upload: recorded });
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    return NextResponse.json({ error: message }, { status: 500 });
  }
}