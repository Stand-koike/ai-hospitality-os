# プロジェクト状況（藍 ai / ai-hospitality-os）

**最終更新**: 2026-12-02  
**正本**: https://github.com/Stand-koike/ai-hospitality-os

このファイルは「いま何が終わって、次に何か」を短くまとめたものです。詳細は各ドキュメントを参照してください。

---

## いまどこ？

| フェーズ | 状態 | 説明 |
|----------|------|------|
| **Phase 0** プロダクト定義 | **完了** | `docs/`（01〜09）・`decision-log/` |
| **Phase 1** 仕様 | **完了（Ready）** | `specs/phase-1-implementation.md` §15 · `phase-1-exit-criteria.md` |
| **Phase 1.5** Batch α | **実装中** | `specs/phase-1.5-profiling.md` v0.1 · Guest Moment / ナッジ / CI プロンプト |
| **Phase 1** 実装（`apps/web`） | **Step 8 完了**（PR #4: UX F1–F5 はマージ待ち） | Brief〜Timeline + 共有 PIN 認証 + AI 参考要約 |
| **CI** | **あり** | `.github/workflows/ci.yml`（lint · build · verify） |
| パイロット施設 | 未決定 | 7 室・1 施設（名称・地域・OTA は未決） |

**結論**: 残りは **Step 9（Paper Output）** とパイロット施設決定・本番 secrets の設定。

---

## リポジトリの中身

```
ai-hospitality-os/
├── README.md          … 入口
├── STATUS.md          … 本ファイル
├── docs/              … プロダクト正本
├── decision-log/      … ADR（予約取り込み・PMS 境界など）
├── specs/             … Phase 1 実装仕様・Phase 1.5 プロファイリング（Batch α）・出口条件
├── templates/         … 標準 CSV テンプレ（インポート用）
├── apps/web/          … Phase 1 MVP（Brief / Import / Resolution / Summary / Timeline）
├── .github/workflows/ … CI
└── .cursor/           … Cloud Agent 用環境設定
```

**含めないもの**: `presenter-gesture-mvp`（別プロダクト）、Make/Sheets 前提の取込、予約メール解析。

---

## 次にやること（推奨順）

1. **PO 確認**: [specs/phase-1.5-profiling.md](specs/phase-1.5-profiling.md) のファクトカテゴリ・Open Questions
2. **Batch α 実装**: Guest Moment + クイックキャプチャ + ナッジ + CI 後プロンプト（Phase 1.5 仕様承認後）
3. **Step 9**: Paper Output（Brief から印刷）
4. 本番 `STAFF_ACCESS_PIN` / `AUTH_SESSION_SECRET` / （任意）`OPENAI_API_KEY`
5. パイロット施設決定
6. 出口条件の最終確認: [specs/phase-1-exit-criteria.md](specs/phase-1-exit-criteria.md)

**デバイス（決定済）**: メイン＝タブレット/PC。モバイル＝Brief 確認 + Timeline メモ（Resolution はメイン端末）→ [decision-log/20261001-device-strategy-phase1.md](decision-log/20261001-device-strategy-phase1.md)

---

## Cursor / Cloud Agent

- 作業リポジトリは **このリポジトリ**に設定する
- GitHub 連携・403 対処: [docs/github-cursor-connection.md](docs/github-cursor-connection.md)
- 環境設定: [.cursor/environment.json](.cursor/environment.json)

---

## 迷ったときの読み順

1. [README.md](README.md)
2. [apps/web/README.md](apps/web/README.md)
3. [specs/phase-1-implementation.md](specs/phase-1-implementation.md)
4. [specs/phase-1-exit-criteria.md](specs/phase-1-exit-criteria.md)