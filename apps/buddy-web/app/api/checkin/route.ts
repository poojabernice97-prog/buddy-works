import { apiErrorMessage } from "@/lib/api-errors";
import { requireUser } from "@/lib/auth";
import { runMorningCheckIn } from "@/lib/buddy/chat";
import { NextResponse } from "next/server";

export async function POST() {
  const user = await requireUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const content = await runMorningCheckIn(user.id);
    return NextResponse.json({
      message: { role: "assistant", content, kind: "morning-check-in" },
    });
  } catch (error) {
    return NextResponse.json(
      { error: apiErrorMessage(error) },
      { status: 500 },
    );
  }
}