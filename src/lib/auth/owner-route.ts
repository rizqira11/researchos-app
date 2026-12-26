import { NextResponse, type NextRequest } from "next/server";
import { readWorkspace, writeWorkspace } from "@/lib/db/blob-sync";
import { SESSION_COOKIE, getSessionPayload, isSameOrigin } from "./session";
import { runWithUserId } from "./user-context";

/**
 * Wraps every data route: verifies the signed session cookie, binds the
 * request to that user's isolated SQLite/Blob workspace, and persists writes.
 */
export function ownerRoute<C>(
  handler: (req: Request, context: C) => Response | Promise<Response>
) {
  return async (req: NextRequest, context: C): Promise<Response> => {
    const session = getSessionPayload(req.cookies.get(SESSION_COOKIE)?.value);
    if (!session) {
      return NextResponse.json({ error: "Sign in required" }, { status: 401 });
    }
    const isRead = req.method === "GET" || req.method === "HEAD";
    if (!isRead && !isSameOrigin(req)) {
      return NextResponse.json(
        { error: "Cross-origin request refused" },
        { status: 403 }
      );
    }
    return runWithUserId(session.sub, async () => {
      try {
        const run = async () => handler(req, context);
        const res = await (isRead ? readWorkspace(run) : writeWorkspace(run));
        res.headers.set("Cache-Control", "private, no-store");
        return res;
      } catch (error) {
        console.error("Workspace storage error:", error);
        return NextResponse.json(
          {
            error: isRead
              ? "Workspace storage is unavailable. Try again."
              : "The change was not saved. Reload and try again.",
          },
          { status: 503 }
        );
      }
    });
  };
}
