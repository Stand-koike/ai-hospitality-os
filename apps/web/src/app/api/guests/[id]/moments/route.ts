import type { MomentCategoryId } from "@/db/schema";
import { enforceApiSession } from "@/lib/auth/enforce-api-session";
import { staffLabelFromSession } from "@/lib/auth/request-session";
import { getFacilityToday } from "@/lib/brief/timezone";
import { isValidCategoryId } from "@/lib/moments/categories";
import { getGuestById } from "@/lib/repositories/guests";
import { createGuestMoment, listMomentsForGuest } from "@/lib/repositories/moments";
import {
  listPendingPromptsForGuest,
  updateCapturePromptStatus,
} from "@/lib/repositories/capture-prompts";

export const dynamic = "force-dynamic";

type Props = { params: Promise<{ id: string }> };

export async function GET(_request: Request, { params }: Props) {
  const auth = await enforceApiSession();
  if (auth instanceof Response) return auth;
  const { id } = await params;
  const guest = getGuestById(id);
  if (!guest) {
    return Response.json({ error: "お客様が見つかりません" }, { status: 404 });
  }
  const moments = listMomentsForGuest(id);
  return Response.json({ moments });
}

export async function POST(request: Request, { params }: Props) {
  const auth = await enforceApiSession();
  if (auth instanceof Response) return auth;
  const { id } = await params;
  const guest = getGuestById(id);
  if (!guest) {
    return Response.json({ error: "お客様が見つかりません" }, { status: 404 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "JSON が不正です" }, { status: 400 });
  }

  const o = body as Record<string, unknown>;
  const categoryId =
    typeof o.categoryId === "string" ? o.categoryId : "";
  const summary = typeof o.summary === "string" ? o.summary.trim() : "";
  const detail =
    typeof o.detail === "string" ? o.detail.trim() : undefined;
  const presetKey =
    typeof o.presetKey === "string" ? o.presetKey : undefined;
  const relatedReservationId =
    typeof o.relatedReservationId === "string"
      ? o.relatedReservationId
      : undefined;
  const subjectWho =
    typeof o.subjectWho === "string" ? o.subjectWho.trim() : undefined;

  if (!isValidCategoryId(categoryId)) {
    return Response.json({ error: "カテゴリが不正です" }, { status: 400 });
  }
  if (!summary) {
    return Response.json({ error: "要約を入力してください" }, { status: 400 });
  }

  try {
    const moment = createGuestMoment({
      guestId: id,
      categoryId: categoryId as MomentCategoryId,
      summary,
      detail: detail || null,
      presetKey: presetKey ?? null,
      relatedReservationId: relatedReservationId ?? null,
      createdBy: staffLabelFromSession(auth.session),
      subjectWho: subjectWho ?? null,
    });

    const today = getFacilityToday();
    const pending = listPendingPromptsForGuest(id, today).filter(
      (p) => p.promptKind === "after_check_in",
    );
    for (const p of pending) {
      updateCapturePromptStatus(p.id, "completed");
    }

    const { memoCaptureHints } = await import("@/lib/dietary/registration-hint");
    const captureHints = memoCaptureHints(moment.summary);
    const saveHint =
      captureHints.allergy?.message ?? captureHints.dietary?.message ?? null;
    return Response.json({ moment, saveHint, captureHints }, { status: 201 });
  } catch (e) {
    const msg = e instanceof Error ? e.message : "保存に失敗しました";
    return Response.json({ error: msg }, { status: 400 });
  }
}