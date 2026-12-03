# apps/web — 藍 ai Phase 1 MVP

**ステータス**: Step 8 完了（認証 + AI 参考要約） / 次は Step 9 Paper Output

## スタック

Next.js 15 · TypeScript · Drizzle ORM · SQLite（`data/lan-ai.db`）

→ [decision-log/20261001-phase1-tech-stack.md](../../decision-log/20261001-phase1-tech-stack.md)

## セットアップ

```bash
cd apps/web
cp .env.example .env
# .env で STAFF_ACCESS_PIN と AUTH_SESSION_SECRET を必ず設定（本番）
npm ci
npm run db:migrate
```

### 認証

7室規模の **施設共有 PIN**（`STAFF_ACCESS_PIN`）とセッション署名用 `AUTH_SESSION_SECRET`（16文字以上）。

- 未ログイン時は `/login` へリダイレクト（ページ・API とも）
- セッション Cookie: `lan_ai_session`（HttpOnly · 14日）
- 開発のみ: PIN 未設定時は `dev-pin`（本番では不可）
- `STAFF_ADMIN_NAMES`（**パイロット運用では設定推奨**）: 区切りは **`,`（半角カンマ）**、**`、`（読点）**、**`，（全角カンマ）** のみ（NFKC 正規化後に照合）。**名前内の空白は区切りになりません**（例: `店長 佐藤` は一人の表示名）。ここに載った**ログイン表示名**のスタッフは、他者が紐付けた予約の「紐付けを外す」やアレルギー記録の削除・移し替え却下（非管理者は 403）など管理者操作ができます。
  - **未設定時は管理者なし**: `STAFF_ADMIN_NAMES` を空のままにすると、誰も管理者にならず【安全】の「外す」や他スタッフの紐付け解除は 403 になります。
  - **アレルギー入力ルール（Round 17）**: 【安全】はゲスト詳細の「アレルギー（チェック欄）」に登録した構造化データのみです。食事の自由文・苦手メモは好みとして残し、文言から【安全】や要確認にしません。アレルギーが疑われる文脈では「アレルギーならチェックで登録」ヒントのみ表示します。
  - **警告（個人 PIN 導入前）**: 画面上に名前を入力できればそのまま管理者になれます。**実名 1〜2 名に限定**し、施設 LAN 内のみで使い、**`STAFF_ACCESS_PIN` は 6 桁以上**にしてください。区切りはカンマ・読点・全角カンマのみ（名前内の空白は区切りにしない）。
  - 例: `STAFF_ADMIN_NAMES=支配人,副支配人`（`.env.example` 参照）
  - 紐付け者本人は常に解除可能。紐付け時の判断者が空／「スタッフ」の場合は、名前付きスタッフなら誰でも解除可。
- `TRUSTED_PROXY=1` のときだけ `X-Forwarded-For` を信頼します（ログイン試行のレート制限は端末アドレス＋表示名ごと。ロックアウトはプロセス再起動でリセットされます）。

### AI 参考要約

Guest Summary ページに 3–8 文の **参考用** 要約（接客指示なし）。

| 環境変数 | 説明 |
|----------|------|
| `AI_PROVIDER=stub` | 決定的スタブ（CI 既定） |
| `AI_PROVIDER=openai` + `OPENAI_API_KEY` | OpenAI Chat Completions |
| `OPENAI_MODEL` | 省略時 `gpt-4o-mini` |

### 要配慮個人情報（Round 18 · 準備）

`guest_allergies` / `guest_dietary_restrictions` / 移行・監査テーブル（`guest_allergy_*` / `guest_dietary_audit`）は **アレルギー・食事制限**の要配慮個人情報候補です。削除はソフトデリートで、監査ログに残ります。**利用目的の定義・同意・開示方針は次フェーズ**で整えます（本 MVP では README 上の注意のみ）。

API 失敗時はスタブにフォールバックし、ページは常に表示されます。

## 開発

```bash
npm run dev          # http://localhost:3000
npm run verify:foundation
npm run verify:import
npm run verify:resolution
npm run verify:all
curl -s http://localhost:3000/api/health
curl -s http://localhost:3000/api/brief/today
```

## 実装順

[specs/phase-1-implementation.md](../../specs/phase-1-implementation.md) §12

| Step | 状態 |
|------|------|
| 1 Foundation | **完了** |
| 2 Import + upsert | **完了** |
| 3 Guest 一覧 | **完了**（`/guests`） |
| 4 Guest Resolution | **完了**（`/resolution`, 候補・Stay 生成） |
| 5 Today's Brief | **完了**（`/` ホーム, `/api/brief/today`） |
| 6 Guest Summary | **完了**（`/guests/[id]`） |
| 7 Timeline | **完了**（追記 API + `/guests/[id]/timeline`） |
| 8 AI 参考要約 | **完了** |
| 9 Paper | 未着手 |

共有 PIN 認証は全画面・PII を含む API を保護。

## ディレクトリ

```text
src/db/           … スキーマ・マイグレーション
src/lib/repositories/ … Guest / Reservation / Stay / Timeline CRUD
src/app/          … Next.js UI（ホーム = Today's Brief, Guest Summary, Timeline）
src/lib/brief/    … 施設日付・到着/出発一覧
```
