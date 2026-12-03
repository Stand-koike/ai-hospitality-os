# Round 17 structured allergy + addenda

## Design

- 【安全】single source: `guest_allergies` structured rows only.
- Legacy `health_allergy` / mixed sentences → 移し替え待ち until migrated or dismissed.
- Dietary restrictions: `guest_dietary_restrictions` → `制限:` prep rows (not 【安全】).
- Free text: hints only (`memoCaptureHints`), no phrasing-based safety.

## Addendum GM (G–K)

- G: README documents `,` / `、` / `，` and space for `STAFF_ADMIN_NAMES`.
- H: Common allergens include 牡蠣・帆立・いか.
- I: 食事の制限 UI + prep after 【安全】/要確認.
- J: Timeline/moment/capture hints with 1-tap links.
- K: Duplicate free-text egg hidden when structured 卵 exists for same person.