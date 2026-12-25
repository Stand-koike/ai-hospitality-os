const OTHER_TEXT_MAX = 80;
const SUBJECT_WHO_MAX = 24;

/** スタッフ向け表示に混ざると誤解を招くマーカー */
const FORBIDDEN_MARKERS = /【\s*(?:安全|避けたい|確認済)/;

export type AvoidFieldValidation =
  | { ok: true }
  | { ok: false; field: "otherText" | "subjectWho"; message: string };

/**
 * 文全体が明確な否定（「アレルギーなし」「乳アレルギーはない」「なし」など）のときだけ true。
 * 「エビが苦手（アレルギーではない）」のような注意そのものを含む文は false（保守的に判定する）。
 */
export function isClearNegationAvoidText(text: string | null | undefined): boolean {
  const t = (text ?? "")
    .replace(/[\s　、。.,!！?？「」『』()（）・]/g, "")
    .trim();
  if (!t) return false;
  if (/^(なし|無し|ナシ|なしです|ありません|ないです)$/.test(t)) return true;
  // 「特になし」「特にありません」「問題なし」など、文全体が「無い」を伝えるだけの文。
  // 食材名や注意が続く文は末尾一致にならないため、ここでは拒否対象にしない。
  if (
    /^(特に|とくに)(何も|なにも)?(なし|無し|ない|ありません|ございません|ないです)$/.test(
      t,
    ) ||
    /^(問題|もんだい)(なし|無し|ない|ありません|ございません|ないです)$/.test(t) ||
    /^(何も|なにも)(なし|無し|ない|ありません)$/.test(t)
  ) {
    return true;
  }
  if (/苦手|嫌い|食べられ|腫|かゆ|痛|不可|ダメ|だめ|禁止|症状/.test(t)) {
    return false;
  }
  return /^.{0,16}アレルギー(は|が)?(ない|なし|ではない|ではありません|ありません)$/.test(
    t,
  );
}

export function validateAvoidOtherText(text: string | null | undefined): AvoidFieldValidation {
  const t = text?.trim() ?? "";
  if (!t) {
    return { ok: false, field: "otherText", message: "その他の内容を入力してください" };
  }
  if (isClearNegationAvoidText(t)) {
    return {
      ok: false,
      field: "otherText",
      message:
        "「アレルギーなし」などの否定文は登録不要です。食べられないものがある場合だけ登録してください",
    };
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