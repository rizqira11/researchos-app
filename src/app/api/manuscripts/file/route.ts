import { NextResponse } from "next/server";
import { ownerRoute } from "@/lib/auth/owner-route";
import { getCurrentUserId } from "@/lib/auth/user-context";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { get } from "@vercel/blob";
import { listDocuments } from "@/lib/db/queries";

async function handleGet(req: Request) {
  try {
    const { searchParams } = new URL(req.url);
    const docId = searchParams.get("id");
    if (!docId) {
      return NextResponse.json({ error: "Document id is required" }, { status: 400 });
    }

    const doc = listDocuments().find((d) => d.id === docId);
    if (!doc) {
      return NextResponse.json({ error: "Document not found" }, { status: 404 });
    }

    const userId = getCurrentUserId();
    const safeFileName = doc.document_name.replace(/[^a-zA-Z0-9._-]/g, "_");

    if (doc.storage_path.startsWith("blob://")) {
      const blobPath = doc.storage_path.replace("blob://", "");
      if (!blobPath.startsWith(`researchos-saas/users/${userId}/`)) {
        return NextResponse.json({ error: "Forbidden" }, { status: 403 });
      }
      const res = await get(blobPath, { access: "private" });
      if (!res || res.statusCode !== 200 || !res.stream) {
        return NextResponse.json(
          { error: "File not found in cloud storage" },
          { status: 404 }
        );
      }
      return new NextResponse(res.stream, {
        status: 200,
        headers: {
          "Content-Type": res.blob.contentType || "application/octet-stream",
          "Content-Disposition": `inline; filename="${safeFileName}"`,
        },
      });
    }

    if (doc.storage_path.startsWith("local://uploads/")) {
      const fname = path.basename(doc.storage_path.replace("local://uploads/", ""));
      const uploadDir =
        process.env.VERCEL === "1"
          ? path.join(os.tmpdir(), "researchos-uploads", userId)
          : path.join(process.cwd(), ".data", "uploads", userId);
      const fullPath = path.join(uploadDir, fname);
      if (!fs.existsSync(fullPath)) {
        return NextResponse.json({ error: "Local file missing" }, { status: 404 });
      }
      const fileBuf = fs.readFileSync(fullPath);
      return new NextResponse(fileBuf, {
        status: 200,
        headers: {
          "Content-Type": "application/octet-stream",
          "Content-Disposition": `inline; filename="${safeFileName}"`,
        },
      });
    }

    return NextResponse.json(
      { error: "This document record has no binary attachment" },
      { status: 404 }
    );
  } catch (error) {
    console.error("File download error:", error);
    return NextResponse.json({ error: "Download failed" }, { status: 500 });
  }
}

export const GET = ownerRoute(handleGet);
