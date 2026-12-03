const OTHER_TEXT_MAX = 80;
const SUBJECT_WHO_MAX = 24;

/** スタッフ向け表示に混ざると誤解を招くマーカー */
const FORBIDDEN_MARKERS = /【\s*(?:安全|避けたい|確認済)/;

export type AvoidFieldValidation =
  | { ok: true }
  | { ok: false; field: "otherText" | "subjectWho"; message: string };

export function validateAvoidOtherText(text: string | null | undefined): AvoidFieldValidation {
  const t = text?.trim() ?? "";
  if (!t) {
    return { ok: false, field: "otherText", message: "その他の内容を入力してください" };
  }
  if (t.length > OTHER_TEXT_MAX) {
    return {
      ok: false,
      field: "otherText",
      message: `その他は${OTHER_TEXT_MAX}文字以内で入力してください`,
    };
  }
  if (FORBIDDEN_MARKERS.test(t)) {
    return {
      ok: false,
      field: "otherText",
      message: "【安全】などの記号は使えません。項目はチップから選んでください",
    };
  }
  return { ok: true };
}

export function validateAvoidSubjectWho(text: string | null | undefined): AvoidFieldValidation {
  const t = text?.trim() ?? "";
  if (!t) return { ok: true };
  if (t.length > SUBJECT_WHO_MAX) {
    return {
      ok: false,
      field: "subjectWho",
      message: `対象は${SUBJECT_WHO_MAX}文字以内で入力してください`,
    };
  }
  if (FORBIDDEN_MARKERS.test(t)) {
    return {
      ok: false,
      field: "subjectWho",
      message: "対象名に【安全】などの記号は使えません",
    };
  }
  return { ok: true };
}