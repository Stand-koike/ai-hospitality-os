import {
  listAllergenDefs,
  type AllergenCode,
} from "@/lib/allergies/catalog";
import { allergySources, allergySeverities, type AllergySource } from "@/db/schema";

const ALLOWED_CODES = new Set(listAllergenDefs().map((d) => d.code));

const SUBJECT_ALLOW =
  /^(本人|代表者|不明|子ども|長女|長男|次女|次男|同行者（名前未記入）)$/u;

export type ValidatedAllergyBody = {
  allergenCode: AllergenCode | "other";
  otherText: string | null;
  severity: (typeof allergySeverities)[number];
  subjectWho: string;
  source: AllergySource;
  sourceMomentId: string | null;
  linkedReservationId: string | null;
};

export class AllergyValidationError extends Error {
  constructor(
    message: string,
    readonly status: number = 400,
  ) {
    super(message);
  }
}

export function validateAllergyCreateBody(
  o: Record<string, unknown>,
): ValidatedAllergyBody {
  const rawCode =
    typeof o.allergenCode === "string" ? o.allergenCode.trim() : "";
  const otherText =
    typeof o.otherText === "string" ? o.otherText.trim() : "";
  const severityRaw = typeof o.severity === "string" ? o.severity.trim() : "";
  if (!allergySeverities.includes(severityRaw as (typeof allergySeverities)[number])) {
    throw new AllergyValidationError("重症度の値が不正です");
  }
  const severity = severityRaw as (typeof allergySeverities)[number];

  let allergenCode: AllergenCode | "other";
  if (rawCode === "other") {
    if (!otherText) {
      throw new AllergyValidationError("その他の品目名を入力してください");
    }
    allergenCode = "other";
  } else if (rawCode) {
    if (!ALLOWED_CODES.has(rawCode as AllergenCode)) {
      throw new AllergyValidationError("アレルゲンの種類が不正です");
    }
    allergenCode = rawCode as AllergenCode;
  } else if (otherText) {
    allergenCode = "other";
  } else {
    throw new AllergyValidationError("アレルゲンを選択してください");
  }

  const subjectRaw =
    typeof o.subjectWho === "string" ? o.subjectWho.trim() : "本人";
  if (subjectRaw.length > 48) {
    throw new AllergyValidationError("対象の名前が長すぎます");
  }
  if (
    !SUBJECT_ALLOW.test(subjectRaw) &&
    (subjectRaw.length < 2 || /^[\p{P}\p{S}\s]+$/u.test(subjectRaw))
  ) {
    throw new AllergyValidationError("対象の指定が不正です");
  }

  const sourceRaw =
    typeof o.source === "string" ? o.source.trim() : "profile";
  if (!allergySources.includes(sourceRaw as AllergySource)) {
    throw new AllergyValidationError("登録経路が不正です");
  }

  const sourceMomentId =
    typeof o.sourceMomentId === "string" && o.sourceMomentId.trim()
      ? o.sourceMomentId.trim()
      : null;
  const linkedReservationId =
    typeof o.linkedReservationId === "string" && o.linkedReservationId.trim()
      ? o.linkedReservationId.trim()
      : null;

  return {
    allergenCode,
    otherText: allergenCode === "other" ? otherText : null,
    severity,
    subjectWho: subjectRaw || "本人",
    source: sourceRaw as AllergySource,
    sourceMomentId,
    linkedReservationId,
  };
}