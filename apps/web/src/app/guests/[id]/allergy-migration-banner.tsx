"use client";

import { useRouter } from "next/navigation";
import {
  allergenPrefillCodesFromText,
  guessAllergenFromFreeText,
  guessSeverityFromLegacyText,
} from "@/lib/allergies/catalog";
import { isExactAllergyNegationOnly } from "@/lib/moments/safety";

type Pending = {
  momentId: string;
  summary: string;
  subjectWho: string | null;
};

type Props = {
  guestId: string;
  pending: Pending[];
};

export function AllergyMigrationBanner({ guestId, pending }: Props) {
  const router = useRouter();

  if (pending.length === 0) return null;

  async function dismiss(momentId: string) {
    await fetch(`/api/guests/${guestId}/allergy-migration/${momentId}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "dismiss" }),
    });
    router.refresh();
  }

  async function confirmNone(momentId: string) {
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
    if (code) qs.set("allergen", code);
    if (codes.length > 1) qs.set("allergens", codes.join(","));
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
              <p className="text-zinc-600">対象: {p.subjectWho}</p>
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
                    onClick={() => void dismiss(p.momentId)}
                  >
                    アレルギーではない
                  </button>
                </>
              )}
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}