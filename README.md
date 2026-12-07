# 藍 ai（ai-hospitality-os）

**藍 ai** — Guest-centered **Hospitality OS**（PMS の代替ではない）。

宿泊施設で働く人の**行動変容**を起点に、お客様への理解・記録・共有をつなぎ、接客と関係性を支えるプロダクトです。

**いまの状況**: [STATUS.md](STATUS.md) · 現行実装スコープは [specs/pilot-narai-scope.md](specs/pilot-narai-scope.md)

| 項目 | 内容 |
|------|------|
| 読み | **ai**（AI / I / 愛） |
| カテゴリ | Hospitality OS |
| リポジトリ | プロダクト正本（ドキュメント + `apps/web` MVP） |

## このリポジトリについて

- **`docs/`** — プロダクト設計（01 ブランドブック 〜 09 ロードマップ）
- **`decision-log/`** — ADR 形式の重要意思決定
- **`specs/`** — Phase 1 実装仕様・出口条件
- **`templates/`** — 標準 CSV テンプレート
- **`apps/web/`** — Phase 1 MVP（Next.js）

別プロダクト（例：PDF ジェスチャー MVP）のコードは **含めません**。

## 読み始める順序

1. [docs/01_BRAND_BOOK.md](docs/01_BRAND_BOOK.md)
2. [docs/02_PRODUCT_DEFINITION.md](docs/02_PRODUCT_DEFINITION.md)
3. [docs/03_MVP_SPEC.md](docs/03_MVP_SPEC.md)
4. [docs/04_DOMAIN_MODEL.md](docs/04_DOMAIN_MODEL.md)
5. [docs/05_UI_UX.md](docs/05_UI_UX.md)
6. [decision-log/](decision-log/) — 特に予約取り込み・PMS との境界
7. [specs/phase-1-implementation.md](specs/phase-1-implementation.md) · [specs/phase-1-exit-criteria.md](specs/phase-1-exit-criteria.md)

## Phase 1 の境界（要約）

- **藍 ai は PMS 非代替**。予約の正本は施設側の予約管理（または表運用）に置く。
- **取り込み**：手動入力 + **藍 ai 標準 CSV**（スプレッドシートは CSV 同一経路）。詳細は decision-log。
- **MVP 外**：予約メール解析、Make / Google Sheets / Calendar を前提とした連携、OTA/PMS リアルタイム API。
- **AI（Phase 1）**：Guest 履歴の**要約**のみ（断定・自動接客はしない）。

## パイロット（確定）

個人経営・漁師の民宿 **ならいの風**（下田市外浦）・**7 室**。ねっぱん CSV の日次取り込みからスタート。

## 開発ステータス

- **Phase 0**：プロダクト定義ドキュメント整備 — **完了**
- **ならいの風ピロット**：[`apps/web/`](apps/web/) でコア縦スライス稼働中。LLM 要約・印刷は **意図的に先送り**（[ADR](decision-log/20261208-ai-deferred-not-rejected.md)）— 製品目標は [specs/](specs/) · [09_ROADMAP](docs/09_ROADMAP.md)

### Quick Start（ローカル）

```bash
cd apps/web
cp .env.example .env
# STAFF_ACCESS_PIN / AUTH_SESSION_SECRET を編集
npm ci
npm run db:migrate
npm run dev             # http://localhost:3000 → /login
npm run verify:all      # foundation · import · resolution · recognition · simple
```

**本番で必須の環境変数**: `STAFF_ACCESS_PIN`, `AUTH_SESSION_SECRET`, `STAFF_ADMIN_NAMES`（食べられないものの削除は管理者のみ）。**ピロットでは LLM API は使わない**（将来の補助要約は方針として残し、用途が設計に落ちるまで先送り — [ADR](decision-log/20261208-ai-deferred-not-rejected.md)）。**後回し**: 個人 PIN、APPI、Paper Output、再訪ナッジ、月次メトリクス、音声入力。詳細は [apps/web/README.md](apps/web/README.md)。

## ライセンス

未決定。
