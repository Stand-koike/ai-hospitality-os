/** 宿泊者名・表示名が「実名」としてスコアリング・登録に使えるか */

function stripForNameCheck(name: string): string {
  return name
    .trim()
    .normalize("NFKC")
    .replace(/[\s\u3000]/gu, "");
}

const BANNED_SINGLE =
  /[\u309d\u309e\u303b\u303c\u303d\u31ef\u31ff\u4edd\u3007\u30fc\u3006〃〄〱-〵゠ㇾヽヾゞ]/u;

const MARKS_ONLY =
  /^[\u309d\u309e\u3030-\u3035\u303b\u303c\u303d\u31ef\u31ff\u3007\u30fc\u2010-\u2015\u4edd\u30fc\u3006\u3007\u3006\u7070\u3007\u3007\u300c\u300d\u300e\u300f\u3001\u3002\p{P}\p{S}\d]+$/u;

/** 反復記号・約物のみ、ハングル/注音ジャモのみ等 */
export function isSubstantivePersonName(name: string | null | undefined): boolean {
  const raw = (name ?? "").trim();
  if (!raw) return false;
  const core = stripForNameCheck(raw);
  if (!core) return false;

  const substantive = core.replace(/\p{M}/gu, "");
  if (!substantive || substantive.length === 0) return false;
  if (
    substantive.length <= 2 &&
    [...substantive].every((ch) => BANNED_SINGLE.test(ch) || MARKS_ONLY.test(ch))
  ) {
    return false;
  }
  if (MARKS_ONLY.test(substantive)) return false;

  if (
    /^[\u1100-\u11ff\u3130-\u318f\ua960-\ua97f\ud7b0-\ud7ff]+$/u.test(
      substantive,
    )
  ) {
    return false;
  }

  return /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Hangul}\p{Script=Latin}\p{N}]/u.test(
    substantive,
  );
}