# apps/web — 藍 ai（ならいの風ピロット）

**スコープ正本**: [specs/pilot-narai-scope.md](../../specs/pilot-narai-scope.md)

ゲスト認識・Brief・Guest 閲覧/記録・Timeline・構造化 Moment・避けたい食材チップ。**LLM 要約・Paper 印刷は意図的に未実装**（[ADR](../../decision-log/20261208-ai-deferred-not-rejected.md)）。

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

### データ（ピロット）

- Guest / Reservation / Stay / Timeline
- `guest_moments` — 構造化クイックメモ
- `guest_food_avoidances` — チップ + 確認フラグ

## 検証

```bash
npm run typecheck
npm run verify:all
# 任意: verify:summary, verify:ux-flow, verify:gamma2
```

`verify:all` = foundation · import · resolution · recognition · simple · **brief**（CI と同じ）

## 予約取り込み（ねっぱん）

日次で **ねっぱん** CSV を `/import` からアップロード。

| 環境変数 | 説明 |
|----------|------|
| `IMPORT_CSV_PROFILE` | `standard`（既定）または `neppan` |
| `IMPORT_CSV_MAP_JSON` | 任意。canonical 列名 → 施設 CSV ヘッダーの JSON |

## 意図的に後回し

個人 PIN、APPI、**LLM Guest 要約**（用途が設計に落ちるまで）、**Paper Output**、再訪ナッジ、利用メトリクス、音声入力

## 開発

```bash
npm run dev
npm run seed:recognition-pilot
```

**タブレット・スマホから試す**: 同じ Wi‑Fi で `npm run dev:lan` → `http://<サーバーPCのIP>:3000` — 手順は [docs/pilot-device-access.md](../../docs/pilot-device-access.md)