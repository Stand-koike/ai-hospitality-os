# apps/web — 藍 ai（簡素ピロット）

**ならいの風**を想定した簡素 MVP：ゲスト認識・カテゴリ記録（Guest Moment）・食べられない・避けたいもののチップ管理。

## スタック

Next.js 15 · TypeScript · Drizzle ORM · SQLite（`DATABASE_URL`、例: `file:./data/app.db`）

## セットアップ

```bash
cd apps/web
cp .env.example .env
# STAFF_ACCESS_PIN と AUTH_SESSION_SECRET を編集
npm ci
npm run db:migrate
npm run dev              # http://localhost:3000 → /login
```

### 認証

共有 PIN（`STAFF_ACCESS_PIN`）と `AUTH_SESSION_SECRET`。ログイン時の**表示名**は記録の `created_by` にのみ使用。`STAFF_ADMIN_NAMES` で管理者を指定（食べられないものの削除など）。

### デモデータ（任意）

```bash
npm run seed:recognition-pilot
```

リピート認識・紐付け候補の検証用データを投入します。

### 記録の入口（統一）

新規記録は **お客様情報** ページの「記録」ブロック（`#profile-capture`）と **モバイル記録**（`/guests/:id/capture`）のみ。`POST /api/guests/:id/moments`。

`/guests/:id/timeline` は**閲覧専用**（Moment と過去の自由メモを時系列表示）。自由メモの新規投稿 API はありません。

## データモデル（要点）

- `guest_food_avoidances` — 食べられない・避けたいもの（確認済み昇格あり）
- `guest_moments` — カテゴリ付き記録
- `timeline_entries` — 過去データの自由メモ（読み取り・紐付け解除時の移送のみ）

マイグレーション: `drizzle/0000_lan_ai_simple.sql` + `0001_drop_handoff_and_read.sql`

## 検証

```bash
npm run typecheck
npm run lint
npm run build
npm run verify:all
npm run verify:brief
```

## 予約取り込み（ねっぱん）

日次で CSV を `/import` からアップロード。`IMPORT_CSV_PROFILE=neppan` でねっぱん想定ヘッダーを補助。

## 意図的に含めないもの

外部 AI API、申し送り・既読、音声入力、自由メモの新規投稿 UI。