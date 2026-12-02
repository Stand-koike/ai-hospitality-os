import {
  getSessionFromCookies,
  sessionSidFromSession,
  staffLabelFromSession,
} from "@/lib/auth/request-session";
import { isUsableStaffDisplayName } from "@/lib/auth/staff-display-name";
import {
  markDifferentGuestOnly,
  undoDifferentMark,
} from "@/lib/repositories/repeat-match";
import {
  deferRecognition,
  markDifferentOnly,
  ResolutionError,
  resolveToExistingGuest,
  resolveWithNewGuest,
} from "@/lib/resolution/resolve";
import { httpStatusForGuard } from "@/lib/resolution/resolve-guards";
import { unlinkReservationFromGuest } from "@/lib/resolution/unlink";

export const dynamic = "force-dynamic";

type Params = { params: Promise<{ id: string }> };

export async function POST(request: Request, { params }: Params) {
  const { id } = await params;
  const body = (await request.json()) as {
    action?:
      | "link"
      | "create"
      | "different"
      | "unlink"
      | "defer"
      | "undo_different";
    guestId?: string;
    recognition?: "confirmed_same" | "confirmed_different";
    riskToken?: string;
    actorName?: string;
  };
  void body.actorName;
  const session = await getSessionFromCookies();
  if (!session) {
    return Response.json({ error: "ログインが必要です" }, { status: 401 });
  }
  const staff = staffLabelFromSession(session);
  const sessionSid = sessionSidFromSession(session) ?? "";
  const needsName =
    body.action === "link" ||
    body.action === "different" ||
    body.action === "defer" ||
    body.action === "unlink";
  if (needsName && !isUsableStaffDisplayName(staff)) {
    return Response.json({ error: "表示名付きでログインしてください" }, { status: 403 });
  }

  try {
    if (body.action === "unlink") {
      const out = unlinkReservationFromGuest(id, staff);
      return Response.json(out);
    }
    if (body.action === "defer") {
      deferRecognition(id, staff);
      return Response.json({ ok: true });
    }
    if (body.action === "undo_different") {
      undoDifferentMark(id, staff);
      return Response.json({ ok: true });
    }
    if (body.action === "different") {
      markDifferentOnly(id);
      markDifferentGuestOnly(id, staff);
      return Response.json({ ok: true });
    }
    if (body.action === "create") {
      const result = resolveWithNewGuest(id, { decidedBy: staff });
      return Response.json(result);
    }
    if (body.action === "link" && body.guestId) {
      const result = resolveToExistingGuest(id, body.guestId, {
        decidedBy: staff,
        recognition: body.recognition ?? "confirmed_same",
        riskToken: body.riskToken,
        sessionSid,
      });
      return Response.json(result);
    }
    return Response.json({ error: "action と guestId が必要です" }, { status: 400 });
  } catch (err) {
    const status = httpStatusForGuard(err);
    if (status !== 500) {
      return Response.json(
        { error: err instanceof Error ? err.message : "失敗しました" },
        { status },
      );
    }
    if (err instanceof ResolutionError) {
      return Response.json({ error: err.message }, { status: 400 });
    }
    throw err;
  }
}