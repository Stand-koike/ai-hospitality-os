# プロジェクト状況（藍 ai / ai-hospitality-os）

**最終更新**: 2026-12-08  
**正本**: https://github.com/Stand-koike/ai-hospitality-os

「いま何が終わっていて、何を**意図的にやっていないか**」の短いまとめ。**現行実装のスコープ正本**は [specs/pilot-narai-scope.md](specs/pilot-narai-scope.md)。

---

## いまどこ？

| フェーズ | 状態 | 説明 |
|----------|------|------|
| **Phase 0** プロダクト定義 | **完了** | `docs/`（01〜09）・`decision-log/` |
| **Phase 1** 仕様（製品目標） | **完了（Ready）** | `specs/phase-1-implementation.md` · `phase-1-exit-criteria.md` |
| **ならいの風ピロット**（`apps/web`） | **コア実装済** | 取込〜Brief〜Guest 閲覧/記録〜Timeline/Moment。詳細は pilot スコープ |
| **CI** | **あり** | `verify:all` = foundation · import · resolution · recognition · simple · brief |
| パイロット施設 | **確定** | **ならいの風**（下田市外浦・7 室）· ねっぱん日次 CSV |

**結論**: 現場試行に必要な縦スライスは揃っている。**LLM 要約（仕様 Step 8）と Paper（Step 9）は意図的に未実装** — [ADR: AI 先送り](decision-log/20261208-ai-deferred-not-rejected.md)。

---

## 誤解しやすい点（2026-12 整理）

| よくある誤読 | 実際 |
|--------------|------|
| 「AI をやめた」 | **LLM をピロットに載せないだけ**。将来の補助要約は方針として残す（用途が設計に落ちるまで先送り） |
| 「Step 8 まで完了」 | 仕様の **Step 8 = LLM 要約は未実装**。代わりに **前回までの記録**等の決定的表示 |
| 「Paper が残タスクで遅れ」 | **ピロットでは意図的スコープ外**（製品目標には残る） |
| 「Batch β 実装済み」 | リピート向け UI の一部はあるが **出典付き AI 本番は対象外** |

---

## リポジトリの中身

```
ai-hospitality-os/
├── README.md
├── STATUS.md              … 本ファイル
├── specs/
│   ├── phase-1-*.md       … 製品目標
│   └── pilot-narai-scope.md … ★ 現行実装の正本
├── decision-log/          … ADR（AI 先送り含む）
├── apps/web/              … ピロット MVP
└── .github/workflows/     … CI
```

---

## 次にやること（優先は PO・現場）

1. 本番 secrets（`STAFF_ACCESS_PIN` / `AUTH_SESSION_SECRET` / `STAFF_ADMIN_NAMES`）
2. ねっぱん CSV の日次運用・Resolution 運用の定着
3. **AI 要約**: 出典・ゲートが固まってから ADR 更新のうえ実装（先送り中）
4. **Paper Output**: 施設の朝礼運用が決まった段階で（先送り中）

Phase 1.5 仕様の Batch 追加分は [phase-1.5-profiling.md](specs/phase-1.5-profiling.md) を参照するが、**ピロット判定には pilot スコープを使う**。

**デバイス**: メイン＝タブレット/PC。モバイル＝Brief 確認 + 記録（Resolution はメイン）→ [device-strategy ADR](decision-log/20261001-device-strategy-phase1.md)

---

## 迷ったときの読み順

1. [specs/pilot-narai-scope.md](specs/pilot-narai-scope.md)
2. [decision-log/20261208-ai-deferred-not-rejected.md](decision-log/20261208-ai-deferred-not-rejected.md)
3. [apps/web/README.md](apps/web/README.md)
4. [specs/phase-1-exit-criteria.md](specs/phase-1-exit-criteria.md)（製品の長期目標）