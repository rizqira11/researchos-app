import { NextResponse } from "next/server";
import { ownerRoute } from "@/lib/auth/owner-route";
import crypto from "node:crypto";
import { getDb } from "@/lib/db/sqlite";
import { runAiAssist, type AiMode } from "@/lib/ai/engine";

async function handlePost(req: Request) {
  try {
    const body = (await req.json()) as {
      conversationId?: string | null;
      mode?: AiMode;
      prompt?: string;
      projectId?: string | null;
      manuscriptId?: string | null;
      documentId?: string | null;
    };

    if (!body.prompt || !body.prompt.trim()) {
      return NextResponse.json(
        { error: "Prompt cannot be empty" },
        { status: 400 }
      );
    }

    const mode: AiMode = body.mode || "assistant";
    const result = await runAiAssist({
      mode,
      prompt: body.prompt.trim(),
      projectId: body.projectId,
      manuscriptId: body.manuscriptId,
      documentId: body.documentId,
    });

    const db = getDb();
    const now = new Date().toISOString();
    let conversationId = body.conversationId || null;

    if (!conversationId) {
      conversationId = crypto.randomUUID();
      db.prepare(
        `INSERT INTO ai_conversations (id, title, context_type, created_at) VALUES (?, ?, ?, ?)`
      ).run(
        conversationId,
        body.prompt.trim().slice(0, 64),
        mode,
        now
      );
    }

    db.prepare(
      `INSERT INTO ai_messages (id, conversation_id, role, content, metadata, created_at)
       VALUES (?, ?, 'user', ?, ?, ?)`
    ).run(
      crypto.randomUUID(),
      conversationId,
      body.prompt.trim(),
      JSON.stringify({ mode, projectId: body.projectId, manuscriptId: body.manuscriptId }),
      now
    );

    db.prepare(
      `INSERT INTO ai_messages (id, conversation_id, role, content, metadata, created_at)
       VALUES (?, ?, 'assistant', ?, ?, ?)`
    ).run(
      crypto.randomUUID(),
      conversationId,
      result.answer,
      JSON.stringify({
        provider: result.provider,
        model: result.model,
        groundedSources: result.groundedSources,
        disclaimer: result.disclaimer,
      }),
      new Date().toISOString()
    );

    return NextResponse.json({
      conversationId,
      ...result,
    });
  } catch (error) {
    console.error("AI assist error:", error);
    return NextResponse.json(
      { error: "AI request failed" },
      { status: 500 }
    );
  }
}

export const POST = ownerRoute(handlePost);
