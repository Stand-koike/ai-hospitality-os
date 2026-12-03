# Round 16 report (PR #14, base `9730e44`)

## Checks (exit codes)

| Check | Exit |
|-------|------|
| `npm run typecheck` | 0 |
| `npm run build` | 0 |
| `npm run verify:recognition` | 0 |
| `npm run verify:all` | 0 |

## HEAD (pre-commit snapshot)

`9730e4479d8db7d9b675853a54d86a3aaaf005a3` → replaced after push by Round 16 commit(s).

## Per-item (red-team → status)

1. **Health 無し/括弧除く・否定・特にないけどえび** — **fixed** (`safety-text`, `hasParenExceptAllergen`, `healthAllergySuspectLine`, `foodAllergyCtx`)
2. **特定アレルギー否定・純否定の配慮/AI引用** — **fixed** (`isSpecificAllergenNegationOnly`, `repeat-prep`, `cited-suggestions`)
3. **藤原 修 pilot 蒸し蟹は苦手 → 要確認（紐付け前後）** — **fixed** (`avoidDislikeConfirmPrepLabel`, `isPreferenceOnlySummary`, prep dedupe)
4. **【安全】ヘッダ dedupe 単一ソース** — **fixed** (`safety-display.ts` → page/brief/in-house)
5. **ダミー連絡先・施設代表除外** — **fixed** (`contact-placeholders.ts`, `.env.example`)
6. **自前【安全】が unlink【安全】より前** — **fixed** (prep-rules 順・rank)
7. **命に関わる＋食物同文のみ【安全】** — **fixed** (`lifeThreatWithFoodInSameSentence`, `foodAllergyCtx` 静かに/関わる除外)
8. **牡蠣/帆立/豚肉/ハラール/アルコール → 要確認** — **fixed** (`dietaryRestrictionConfirmLabel`)
9. **別の方でピア【安全】行非表示** — **fixed** (`guestsJudgedDifferentPeople`)
10. **STAFF_ADMIN_NAMES 共通パース・未設定=管理者なし** — **fixed** (`staff-admin.ts`, README)
11. **迭字のみ表示名 400** — **fixed** (`staff-display-name.ts`)

## Screenshots (default seed / pilot)

- `/opt/cursor/artifacts/wave16-fujiwara-prep-linked.png`
- `/opt/cursor/artifacts/wave16-guest-header-deduped-safety.png`

## Artifacts

- `/opt/cursor/artifacts/verify-all-round16-full.log`
- `/opt/cursor/artifacts/build-round16.log`