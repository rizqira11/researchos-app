import { NextResponse } from "next/server";
import { ownerRoute } from "@/lib/auth/owner-route";
import { getDb } from "@/lib/db/sqlite";
import { safeJsonParse } from "@/lib/utils";

async function handleGet(req: Request) {
  const { searchParams } = new URL(req.url);
  const conversationId = searchParams.get("id");
  const db = getDb();

  const conversations = db
    .prepare("SELECT * FROM ai_conversations ORDER BY created_at DESC LIMIT 30")
    .all()
    .map((c) => ({
      id: String(c.id),
      title: String(c.title),
      context_type: String(c.context_type),
      created_at: String(c.created_at),
    }));

  const activeId = conversationId || conversations[0]?.id || null;
  const messages = activeId
    ? db
        .prepare(
          "SELECT * FROM ai_messages WHERE conversation_id = ? ORDER BY created_at ASC"
        )
        .all(activeId)
        .map((m) => ({
          id: String(m.id),
          role: String(m.role) as "user" | "assistant",
          content: String(m.content),
          metadata: safeJsonParse<Record<string, unknown>>(String(m.metadata || "{}"), {}),
          created_at: String(m.created_at),
        }))
    : [];

  return NextResponse.json({ conversations, activeId, messages });
}

export const GET = ownerRoute(handleGet);
