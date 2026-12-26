import { NextResponse } from "next/server";
import { ownerRoute } from "@/lib/auth/owner-route";
import { getCurrentUserId } from "@/lib/auth/user-context";
import crypto from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { put } from "@vercel/blob";
import mammoth from "mammoth";
import OpenAI from "openai";
import { extractText } from "unpdf";
import { isBlobPersistenceEnabled } from "@/lib/db/blob-sync";
import { getDb, logAudit } from "@/lib/db/sqlite";
import { parseManuscriptText } from "@/lib/manuscript-parser";

const MAX_BYTES = 15 * 1024 * 1024; // 15 MB

async function runImageVisionOcr(buffer: Buffer, mimeType: string): Promise<string> {
  const openaiKey = process.env.OPENAI_API_KEY?.trim();
  const gatewayKey = process.env.AI_GATEWAY_API_KEY?.trim();
  const useOpenAiDirect = Boolean(openaiKey && openaiKey.length > 10);
  const apiKey = useOpenAiDirect ? openaiKey : gatewayKey;
  if (!apiKey || apiKey.length < 10) return "";

  try {
    const client = new OpenAI({
      apiKey,
      ...(!useOpenAiDirect && gatewayKey ? { baseURL: "https://ai-gateway.vercel.sh/v1" } : {}),
    });
    const model =
      process.env.OPENAI_MODEL || (useOpenAiDirect ? "gpt-4o-mini" : "openai/gpt-4o-mini");
    const b64 = buffer.toString("base64");
    const completion = await client.chat.completions.create({
      model,
      temperature: 0,
      messages: [
        {
          role: "user",
          content: [
            {
              type: "text",
              text: "Transcribe all visible text from this academic manuscript page accurately, preserving Title, Authors, Abstract, and Keywords headings.",
            },
            {
              type: "image_url",
              image_url: { url: `data:${mimeType};base64,${b64}` },
            },
          ],
        },
      ],
    });
    return completion.choices[0]?.message?.content?.trim() || "";
  } catch {
    return "";
  }
}

async function handlePost(req: Request) {
  try {
    const formData = await req.formData();
    const file = formData.get("file");
    const manuscriptId = formData.get("manuscriptId");
    const projectId = formData.get("projectId");

    if (!(file instanceof File)) {
      return NextResponse.json(
        { error: "Upload a valid file (.pdf, .docx, .txt, .md, or image)." },
        { status: 400 }
      );
    }

    if (file.size > MAX_BYTES) {
      return NextResponse.json(
        { error: "File exceeds 15 MB limit." },
        { status: 400 }
      );
    }

    const arrayBuffer = await file.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);
    const ext = path.extname(file.name).toLowerCase();
    const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, "_");
    const fileId = crypto.randomUUID();
    const userId = getCurrentUserId();
    const blobPath = `researchos-saas/users/${userId}/manuscripts/${fileId}-${safeName}`;

    // 1. Persist original file to Private Vercel Blob (or local folder in dev)
    let storagePath = `local://uploads/${fileId}-${safeName}`;
    if (isBlobPersistenceEnabled()) {
      await put(blobPath, buffer, {
        access: "private",
        allowOverwrite: true,
        addRandomSuffix: false,
        contentType: file.type || "application/octet-stream",
        abortSignal: AbortSignal.timeout(10000),
      });
      storagePath = `blob://${blobPath}`;
    } else {
      const uploadDir =
        process.env.VERCEL === "1"
          ? path.join(os.tmpdir(), "researchos-uploads", userId)
          : path.join(process.cwd(), ".data", "uploads", userId);
      if (!fs.existsSync(uploadDir)) fs.mkdirSync(uploadDir, { recursive: true });
      fs.writeFileSync(path.join(uploadDir, `${fileId}-${safeName}`), buffer);
    }

    // 2. Extract text based on file type
    let rawText = "";
    let extractionMethod = "Plain Text";

    if (ext === ".pdf" || file.type === "application/pdf") {
      extractionMethod = "PDF Text Extraction";
      try {
        const { text } = await extractText(new Uint8Array(arrayBuffer), {
          mergePages: true,
        });
        rawText = text || "";
        if (rawText.trim().length < 60) {
          extractionMethod = "Scanned PDF (no selectable text layer)";
        }
      } catch (err) {
        console.error("PDF parse warning:", err);
        extractionMethod = "PDF uploaded (text extraction unavailable)";
      }
    } else if (
      ext === ".docx" ||
      file.type ===
        "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
    ) {
      extractionMethod = "DOCX Text Extraction";
      try {
        const res = await mammoth.extractRawText({ buffer });
        rawText = res.value || "";
      } catch (err) {
        console.error("DOCX parse warning:", err);
        extractionMethod = "DOCX uploaded (text extraction unavailable)";
      }
    } else if (
      ext === ".png" ||
      ext === ".jpg" ||
      ext === ".jpeg" ||
      ext === ".webp" ||
      file.type.startsWith("image/")
    ) {
      const ocrText = await runImageVisionOcr(buffer, file.type || "image/png");
      if (ocrText) {
        rawText = ocrText;
        extractionMethod = "Vision OCR";
      } else {
        extractionMethod = "Image uploaded (Vision OCR requires active AI Gateway / OpenAI credits)";
      }
    } else {
      rawText = buffer.toString("utf8");
      extractionMethod = "Plain Text";
    }

    // 3. Parse structured academic metadata from extracted text
    const parsed = parseManuscriptText(rawText);

    // 4. If attaching to an existing manuscript, save document record immediately
    let documentId: string | null = null;
    if (typeof manuscriptId === "string" && manuscriptId.trim()) {
      const db = getDb();
      documentId = crypto.randomUUID();
      const now = new Date().toISOString();
      const existingCount = (
        db
          .prepare("SELECT COUNT(*) as cnt FROM documents WHERE manuscript_id = ?")
          .get(manuscriptId.trim()) as { cnt: number }
      ).cnt;

      db.prepare(
        `INSERT INTO documents (
          id, project_id, manuscript_id, document_name, document_type,
          storage_path, version, extracted_text, is_demo, created_at
        ) VALUES (?, ?, ?, ?, 'Manuscript File', ?, ?, ?, 0, ?)`
      ).run(
        documentId,
        typeof projectId === "string" && projectId.trim() ? projectId.trim() : null,
        manuscriptId.trim(),
        file.name,
        storagePath,
        existingCount + 1,
        rawText.slice(0, 12000),
        now
      );

      logAudit(
        "ManuscriptFile",
        documentId,
        "Upload",
        `Uploaded ${file.name} (${extractionMethod})`
      );
    }

    return NextResponse.json({
      fileName: file.name,
      fileSize: file.size,
      storagePath,
      documentId,
      extractionMethod,
      extractedLength: rawText.length,
      extractedExcerpt: rawText.slice(0, 8000),
      detected: parsed,
    });
  } catch (error) {
    console.error("Manuscript upload/extract error:", error);
    return NextResponse.json(
      { error: "Failed to upload or extract manuscript file." },
      { status: 500 }
    );
  }
}

export const POST = ownerRoute(handlePost);
