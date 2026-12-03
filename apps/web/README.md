# apps/web — 藍 ai（簡素ピロット）

**ならいの風**を想定した簡素 MVP：ゲスト認識・クイックメモ・構造化された「避けたい食材／アレルギー確認」チップのみ。自由文からのアレルギー推測・移行フロー・準備チェックリストは含みません。

## スタック

Next.js 15 · TypeScript · Drizzle ORM · SQLite（`data/lan-ai.db`）

## セットアップ

```bash
cd apps/web
cp .env.example .env
npm ci
npm run db:migrate
```

### 認証

施設共有 PIN（`STAFF_ACCESS_PIN`）と `AUTH_SESSION_SECRET`。`STAFF_ADMIN_NAMES` で管理者表示名を指定（避けたい食材の削除は管理者のみ）。

### データモデル（簡素）

- `guest_food_avoidances` — チップ選択 + その他自由文・対象者・確認済フラグ
- `guest_moments` — クイックメモ（好きなもの / 思い出 / 場所 / 記念日 / その他）
- 既存のゲスト・予約・リピートマッチ・ハンドオフ・タイムライン

マイグレーションは `drizzle/0000_lan_ai_simple.sql` の単一ファイルです。

## 検証

```bash
npm run typecheck
npm run verify:all
```

`verify:all` = foundation · import · resolution · recognition · simple

## 予約取り込み（ねっぱん）

日次で **ねっぱん** からエクスポートした CSV を `/import` からアップロードします。

| 環境変数 | 説明 |
|----------|------|
| `IMPORT_CSV_PROFILE` | `standard`（既定）または `neppan` |
| `IMPORT_CSV_MAP_JSON` | 任意。canonical 列名 → 施設 CSV ヘッダー の JSON |

**藍 ai 標準列（canonical）**: `external_reservation_id`, `guest_name`, `check_in`, `check_out`, `email`, `phone`, `guest_name_kana`, `guest_count`, `room`, `source`, `booked_at`, `notes`

**ねっぱんプロファイル**（`IMPORT_CSV_PROFILE=neppan`）は上記の別名を自動推測します（例: `予約番号`→`external_reservation_id`, `宿泊者名`→`guest_name`, `チェックイン`→`check_in`）。足りない列は `IMPORT_CSV_MAP_JSON` で指定してください。

## ピロット運用メモ

- **対象**: 下田市外浦・漁師の民宿 **ならいの風**（7 室）
- **意図的に後回し**: 個人 PIN、APPI 同意フロー、再訪ナッジ、利用メトリクス、音声入力

## 開発

```bash
npm run dev
npm run seed:recognition-pilot
```