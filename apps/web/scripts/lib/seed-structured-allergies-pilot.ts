import { addGuestAllergy } from "../../src/lib/repositories/guest-allergies";
import { createGuestMoment } from "../../src/lib/repositories/moments";

export function seedFujiwaraStructuredAllergies(guestId: string) {
  addGuestAllergy({
    guestId,
    allergenCode: "tamago",
    severity: "symptoms",
    subjectWho: "本人",
    recordedBy: "seed",
    source: "migration",
  });
  addGuestAllergy({
    guestId,
    allergenCode: "soba",
    severity: "life",
    subjectWho: "本人",
    recordedBy: "seed",
    source: "migration",
  });
}

/** 同名別記録デモ（S-C）: カニ・命に関わる */
export function seedSameNameCaseStructuredAllergies(guestId: string) {
  addGuestAllergy({
    guestId,
    allergenCode: "kani",
    severity: "life",
    subjectWho: "本人",
    recordedBy: "seed",
    source: "migration",
  });
}

export function seedUmikaoStructuredAllergies(guestId: string) {
  addGuestAllergy({
    guestId,
    allergenCode: "koukaku",
    severity: "unknown",
    subjectWho: "代表者",
    recordedBy: "seed",
    source: "migration",
  });
}

/** デモ用: 1件だけ文章のまま残す */
export function seedLegacyAllergyTextDemo(guestId: string) {
  createGuestMoment({
    guestId,
    categoryId: "health_allergy",
    summary: "海老は少し気になる（移し替え待ちデモ）",
    createdBy: "キッチン",
    subjectWho: "本人",
  });
}