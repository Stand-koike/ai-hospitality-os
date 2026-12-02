import {
  getSessionFromCookies,
  staffLabelFromSession,
} from "@/lib/auth/request-session";
import { markDifferentGuestOnly } from "@/lib/repositories/repeat-match";
import {
  ResolutionError,
  resolveToExistingGuest,
  resolveWithNewGuest,
} from "@/lib/resolution/resolve";
import { unlinkReservationFromGuest } from "@/lib/resolution/unlink";

export const dynamic = "force-dynamic";

type Params = { params: Promise<{ id: string }> };

export async function POST(request: Request, { params }: Params) {
  const { id } = await params;
  const body = (await request.json()) as {
    action?: "link" | "create" | "different" | "unlink";
    guestId?: string;
    recognition?: "confirmed_same" | "confirmed_different";
  };
  const session = await getSessionFromCookies();
  const staff = staffLabelFromSession(session);

  try {
    if (body.action === "unlink") {
      unlinkReservationFromGuest(id, staff);
      return Response.json({ ok: true });
    }
    if (body.action === "different") {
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
      });
      return Response.json(result);
    }
    return Response.json({ error: "action と guestId が必要です" }, { status: 400 });
  } catch (err) {
    if (err instanceof ResolutionError) {
      const status =
        err.code === "not_found" ? 404 : err.code === "already_linked" ? 409 : 400;
      return Response.json({ error: err.message }, { status });
    }
    throw err;
  }
}
