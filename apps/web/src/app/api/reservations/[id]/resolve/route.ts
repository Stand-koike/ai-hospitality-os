import {
  getSessionFromCookies,
  staffLabelFromSession,
} from "@/lib/auth/request-session";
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
  const session = await getSessionFromCookies();
  const staff = staffLabelFromSession(session);

  try {
    if (body.action === "unlink") {
      unlinkReservationFromGuest(id, staff, {
        actorName: body.actorName,
      });
      return Response.json({ ok: true });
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
        actorName: body.actorName,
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