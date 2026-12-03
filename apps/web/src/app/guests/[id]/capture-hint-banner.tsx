"use client";

import Link from "next/link";
import { allergenPrefillCodesFromText } from "@/lib/allergies/catalog";
import type { AllergyRegistrationHint } from "@/lib/allergies/registration-hint";
import type { DietaryRegistrationHint } from "@/lib/dietary/registration-hint";

type Props = {
  guestId: string;
  allergy: AllergyRegistrationHint | null;
  dietary: DietaryRegistrationHint | null;
  sourceText?: string;
  onNavigate?: () => void;
};

export function CaptureHintBanner({
  guestId,
  allergy,
  dietary,
  sourceText,
  onNavigate,
}: Props) {
  if (!allergy && !dietary) return null;

  function allergyHref() {
    const codes = sourceText?.trim()
      ? allergenPrefillCodesFromText(sourceText)
      : allergy?.guessedCode
        ? [allergy.guessedCode]
        : [];
    const qs = new URLSearchParams();
    if (codes.length > 1) qs.set("allergens", codes.join(","));
    else if (codes[0]) qs.set("allergen", codes[0]);
    qs.set("severity", allergy?.guessedSeverity ?? "unknown");
    return `/guests/${guestId}?${qs.toString()}#guest-allergies`;
  }

  return (
    <div className="mt-2 space-y-2">
      {allergy && (
        <div className="flex flex-wrap items-center gap-2 rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-sm text-amber-950">
          <span>{allergy.message}</span>
          <Link
            href={allergyHref()}
            onClick={() => onNavigate?.()}
            className="min-h-11 inline-flex items-center rounded-lg bg-amber-800 px-3 py-2 text-xs font-medium text-white touch-manipulation"
          >
            アレルギー欄を開く
          </Link>
        </div>
      )}
      {dietary && (
        <div className="flex flex-wrap items-center gap-2 rounded-lg border border-emerald-300 bg-emerald-50 px-3 py-2 text-sm text-emerald-950">
          <span>{dietary.message}</span>
          <Link
            href={`/guests/${guestId}?${new URLSearchParams({
              ...(dietary.guessedCode
                ? { dietary: dietary.guessedCode }
                : {}),
            }).toString()}#guest-dietary`}
            onClick={() => onNavigate?.()}
            className="min-h-11 inline-flex items-center rounded-lg bg-emerald-800 px-3 py-2 text-xs font-medium text-white touch-manipulation"
          >
            食事の制限を開く
          </Link>
        </div>
      )}
    </div>
  );
}