# ならいの風ピロット — 実装スコープ（現行 `main` の正本）

**ステータス**: PO 確定（2026-12-08）  
**施設**: 漁師の民宿 **ならいの風**（下田市外浦・7 室）  
**目的**: このドキュメントで **「入っている／意図的に入れていない」** を一本化し、Phase 1 仕様全文との読み違いを防ぐ。

**製品の長期目標**は変わらない: [phase-1-implementation.md](./phase-1-implementation.md) · [phase-1-exit-criteria.md](./phase-1-exit-criteria.md) · [09_ROADMAP.md](../docs/09_ROADMAP.md)。

---

## 1. ピロットで「できている」とみなすこと

| 領域 | 内容 |
|------|------|
| 取込 | 手動・表・標準 CSV。**ねっぱん**プロファイル（`IMPORT_CSV_PROFILE`） |
| Resolution | 人確認での link / 新規 Guest、候補・注意表示 |
| Brief | 到着・出発・未 Resolution。館内一覧 |
| Guest | **閲覧**（`/guests/[id]`）と **記録**（`/record`）の分離 |
| 記録 | Timeline（自由文）+ Guest Moment（構造化）+ 避けたい食材チップ |
| 認証 | 施設共有 PIN（本番 secrets 必須） |
| 検証 | `npm run verify:all`（CI と同じ） |

**ピロット出口（縦スライス）**: 取込 → Resolution → Brief → Guest 閲覧 → 記録 → Timeline / Moment が現場で回ること（[exit-criteria](./phase-1-exit-criteria.md) の D2 相当）。

---

## 2. 意図的に入れていないこと（未着手＝バグではない）

| 項目 | Phase 1 仕様上の位置 | ピロットの扱い |
|------|----------------------|----------------|
| **LLM による Guest 要約** | Step 8 / A1 / B3 の AI 部分 | **先送り**。[ADR](../decision-log/20261208-ai-deferred-not-rejected.md) — **否定ではなく用途未確定** |
| **Paper Output** | Step 9 / P1–P2 | **先送り**（朝礼・紙の運用は施設と相談） |
| 個人 PIN・アカウント | 将来 | 後回し |
| 申し送りボード・既読フィード | 一度試作後 **方針変更** | **採用しない**（コード削除済み） |
| 外部 AI API・OpenAI 等 | 試作期にあり | **ピロットでは使わない** |
| OTA/PMS API・メール解析 | Phase 1 外 | 対象外（従来どおり） |

### B3（Guest Summary での理解）のピロット版

仕様 B3 の「短文要約（AI）」に対し、ピロットでは次で代替する:

- 今回予約・Stay 集計
- **前回までの記録**（Moment / Timeline からの決定的表示）
- 避けたい食材・注意チップ

---

## 3. Phase 1.5 仕様書との関係

[phase-1.5-profiling.md](./phase-1.5-profiling.md) は **Batch α/β の設計アーカイブ兼ロードマップ**。

- **main に入っているもの**: Moment・クイックキャプチャ・統合 Timeline など **データと UI の一部**
- **入っていないもの**: 出典付き LLM 要約、旧申し送り/既読、仕様内で obsolete とマークした節

迷ったら **本ファイル §1–2** を優先する。

---

## 4. 検証コマンド

```bash
cd apps/web
npm ci && npm run db:migrate
npm run verify:all          # CI と同じ（必須）
npm run verify:summary      # 任意（サマリー組み立て）
npm run verify:ux-flow      # 任意（主要導線）
```

`verify:beta` / `verify:gamma*` / `verify:profiling` は **簡素化後に廃止**（package.json から削除済み）。

---

## 5. 端末からのアクセス

スマホ・タブレットでいつでも試す手順: [docs/pilot-device-access.md](../docs/pilot-device-access.md)

---

## 6. 変更履歴

| 日付 | 内容 |
|------|------|
| 2026-12-08 | 初版。AI 先送りの意味整理、意図的未実装の一覧 |