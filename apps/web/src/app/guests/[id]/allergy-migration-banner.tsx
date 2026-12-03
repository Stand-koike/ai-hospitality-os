"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import {
  allergenPrefillCodesFromText,
  guessAllergenFromFreeText,
  guessSeverityFromLegacyText,
} from "@/lib/allergies/catalog";
import { isExactAllergyNegationOnly } from "@/lib/moments/safety";
import { ADMIN_DISCARD_STAFF_HINT } from "@/lib/auth/admin-discard-hint";

type Pending = {
  momentId: string;
  summary: string;
  subjectWho: string | null;
};

type Props = {
  guestId: string;
  pending: Pending[];
  viewerIsAdmin?: boolean;
};

const DISMISS_UNDO_MS = 8000;

export function AllergyMigrationBanner({
  guestId,
  pending,
  viewerIsAdmin = false,
}: Props) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [undoDismiss, setUndoDismiss] = useState<string | null>(null);

  if (pending.length === 0) return null;

  async function dismiss(momentId: string, _summary: string) {
    if (!viewerIsAdmin) {
      setError(ADMIN_DISCARD_STAFF_HINT);
      return;
    }
    if (
      !window.confirm(
        "この記述はアレルギーではないとして扱います。よろしいですか？",
      )
    ) {
      return;
    }
    setError(null);
    const res = await fetch(
      `/api/guests/${guestId}/allergy-migration/${momentId}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "dismiss" }),
      },
    );
    if (!res.ok) {
      const d = (await res.json()) as { error?: string };
      setError(
        res.status === 403 ? ADMIN_DISCARD_STAFF_HINT : d.error ?? "操作できません",
      );
      return;
    }
    setUndoDismiss(momentId);
    setTimeout(() => setUndoDismiss(null), DISMISS_UNDO_MS);
    router.refresh();
  }

  async function undoDismissAction(momentId: string) {
    await fetch(`/api/guests/${guestId}/allergy-migration/${momentId}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "reopen" }),
    });
    setUndoDismiss(null);
    router.refresh();
  }

  async function confirmNone(momentId: string) {
    if (
      !window.confirm("アレルギーなしとして登録します。よろしいですか？")
    ) {
      return;
    }
    await fetch(`/api/guests/${guestId}/allergy-migration/${momentId}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "confirm_none" }),
    });
    router.refresh();
  }

  function moveLink(momentId: string, summary: string) {
    const codes = allergenPrefillCodesFromText(summary);
    const code = codes[0] ?? guessAllergenFromFreeText(summary);
    const qs = new URLSearchParams();
    if (codes.length > 1) qs.set("allergens", codes.join(","));
    else if (code) qs.set("allergen", code);
    qs.set("severity", guessSeverityFromLegacyText(summary));
    qs.set("migration", momentId);
    router.push(`/guests/${guestId}?${qs.toString()}#guest-allergies`);
  }

  function isNoneDeclaration(summary: string) {
    return (
      isExactAllergyNegationOnly(summary) ||
      /アレルギーなし|アレルギーは特にない|特にない/u.test(summary.trim())
    );
  }

  return (
    <div className="mt-4 rounded-xl border border-orange-300 bg-orange-50 p-4">
      <h2 className="text-base font-semibold text-orange-950">
        アレルギー欄への移し替え待ち（{pending.length}件）
      </h2>
      <ul className="mt-2 space-y-3">
        {pending.map((p) => (
          <li key={p.momentId} className="rounded-lg border border-orange-200 bg-white p-3 text-sm">
            <p className="font-medium text-zinc-800">{p.summary}</p>
            {p.subjectWho && (
              <p className="text-zinc-600">
                対象:{" "}
                {p.subjectWho.trim() === "代表者" ? "本人" : p.subjectWho}
              </p>
            )}
            <div className="mt-2 flex flex-col gap-2 sm:flex-row">
              {isNoneDeclaration(p.summary) ? (
                <button
                  type="button"
                  className="min-h-11 flex-1 rounded-lg bg-emerald-700 px-3 py-2 text-white touch-manipulation"
                  onClick={() => void confirmNone(p.momentId)}
                >
                  アレルギーなしとして登録
                </button>
              ) : (
                <>
                  <button
                    type="button"
                    className="min-h-11 flex-1 rounded-lg bg-orange-700 px-3 py-2 text-white touch-manipulation"
                    onClick={() => moveLink(p.momentId, p.summary)}
                  >
                    移す
                  </button>
                  <button
                    type="button"
                    className="min-h-11 flex-1 rounded-lg border border-zinc-400 px-3 py-2 touch-manipulation"
                    onClick={() => void dismiss(p.momentId, p.summary)}
                  >
                    アレルギーではない
                  </button>
                </>
              )}
            </div>
          </li>
        ))}
      </ul>
      {error && <p className="mt-2 text-sm text-red-700">{error}</p>}
      {undoDismiss && (
        <div className="mt-2 rounded-lg border border-zinc-500 bg-zinc-900 px-3 py-2 text-sm text-white">
          <p>却下しました</p>
          <button
            type="button"
            className="mt-1 min-h-10 rounded bg-white px-3 py-1 text-zinc-900"
            onClick={() => void undoDismissAction(undoDismiss)}
          >
            取り消す
          </button>
        </div>
      )}
    </div>
  );
}