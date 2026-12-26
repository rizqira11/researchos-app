import { NextResponse } from "next/server";
import { ownerRoute } from "@/lib/auth/owner-route";
import crypto from "node:crypto";
import { getDb } from "@/lib/db/sqlite";
import { listNotifications } from "@/lib/db/queries";

async function handleGet() {
  return NextResponse.json({ notifications: listNotifications() });
}

async function handlePatch(req: Request) {
  const body = (await req.json()) as { id?: string; markAllRead?: boolean };
  const db = getDb();
  if (body.markAllRead) {
    db.prepare("UPDATE notifications SET is_read = 1").run();
  } else if (body.id) {
    db.prepare("UPDATE notifications SET is_read = 1 WHERE id = ?").run(body.id);
  }
  return NextResponse.json({ notifications: listNotifications() });
}

async function handlePost(req: Request) {
  const body = (await req.json()) as {
    title?: string;
    message?: string;
    notification_type?: string;
    scheduled_at?: string | null;
  };
  if (!body.title?.trim() || !body.message?.trim()) {
    return NextResponse.json(
      { error: "Title and message are required" },
      { status: 400 }
    );
  }
  const db = getDb();
  const id = crypto.randomUUID();
  db.prepare(
    `INSERT INTO notifications (id, title, message, notification_type, related_entity, is_read, scheduled_at, created_at)
     VALUES (?, ?, ?, ?, NULL, 0, ?, ?)`
  ).run(
    id,
    body.title.trim(),
    body.message.trim(),
    body.notification_type || "Reminder",
    body.scheduled_at || null,
    new Date().toISOString()
  );
  return NextResponse.json({ notifications: listNotifications() }, { status: 201 });
}

export const GET = ownerRoute(handleGet);
export const PATCH = ownerRoute(handlePatch);
export const POST = ownerRoute(handlePost);
