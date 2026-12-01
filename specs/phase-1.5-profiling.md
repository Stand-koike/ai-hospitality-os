# Phase 1.5 — Profiling Specification（Batch α）

**ステータス**: 草案（PO 確認待ち・実装前）  
**バージョン**: v0.1-draft  
**前提**: [phase-1-implementation.md](./phase-1-implementation.md) · [phase-1-exit-criteria.md](./phase-1-exit-criteria.md) · [docs/02](../docs/02_PRODUCT_DEFINITION.md)〜[05](../docs/05_UI_UX.md) · [ADR: 構造化ファクトと Timeline](../decision-log/20261201-structured-facts-vs-timeline.md)  
**後続**: Batch β（リピート準備ブリーフ・同行メタ・出典付き AI）— 本仕様 §10 で入力とする

---

## 1. 目的（オーナー目標との接続）

| 項目 | 内容 |
|------|------|
| **主目的** | **リピーター**にワンランク上のもてなしを可能にする **ゲスト・プロファイリングの土台**を置く。**新規**では、現場が **細かい気づきを 30 秒以内に残し、残したいと感じる** 行動を起こせるようにする |
| **差別化の線引き** | アレルギー・申し送り・予約メモの可視化は **テーブルステークス**（Phase 1 の Brief メモ表示等）。藍 ai の差別化は **人に紐づく構造化ファクト（Guest Moment）の蓄積**と、それに基づく将来のリピート準備・AI（Batch β） |
| **行動ループ（拡張）** | 理解 → 接客 → **気づきをカテゴリ付きで残す** → 共有 → 次の接客。**自由メモ（Timeline）** は残し、**構造化 Moment** と併用する |

---

## 2. スコープ

### 2.1 Batch α で含めるもの

| # | 機能 | 概要 |
|---|------|------|
| P1 | **Guest Moment** | 軽量な構造化ファクト（カテゴリ + 短文 + 任意の詳細）。Guest に紐づき、**追記・上書きしない**（同一カテゴリは「最新を優先表示」し、履歴は保持） |
| P2 | **クイックキャプチャ** | Summary / プロンプト画面から **1 タップでカテゴリ選択** → プリセットチップ or 1 行入力 → 保存。**30 秒ルール**準拠 |
| P3 | **「まだ分かっていない」ナッジ** | **新規 Guest**（下記定義）向けに、未記録カテゴリを Guest Summary 等に表示 |
| P4 | **イベント駆動キャプチャ** | **チェックイン後**にアプリ内プロンプト（必須スコープ）。**夕食後**・**チェックアウト前**は **任意スコープ**（フラグで ON/OFF 可、デフォルトはチェックインのみ） |
| P5 | **Timeline との統合表示** | 時系列では Moment と `staff_note` を **同一タイムライン**で閲覧（データは [ADR](../decision-log/20261201-structured-facts-vs-timeline.md) に従い分離保管） |
| P6 | **検証スクリプト** | `verify:profiling`（CI 組み込みは Phase 1.5 実装 PR で実施） |

### 2.2 スコープ外（Batch α）

| 除外 | 理由 |
|------|------|
| Batch β のリピート準備ブリーフ・人数差分 UI・出典付き AI 本番 | データ供給のみ本仕様で定義 |
| 同行者を独立 Guest としてリンクする Relationship グラフ | Batch β の予約メタで足りる前提 |
| 音声入力・LINE・PMS API | 将来 |
| センシティブ情報の細かい権限・マスキング | ADR 化継続。Phase 1.5 は「短く・追記」方針を維持 |
| UI のビジュアル polish（デザインシステム拡張） | 明示的に対象外 |
| 紙面への Moment 全文印刷 | Paper は Phase 1 Step 9 の範囲のまま |

### 2.3 Phase 1 実装との関係

- Phase 1 縦スライス（Import → Resolution → Brief → Summary → Timeline → AI）は **維持**。
- Phase 1.5 は **Summary / Timeline / Brief 表示の拡張**と **新 API・テーブル**を追加する。Breaking change は Timeline 既存クライアントに対し **レスポンス形状の後方互換拡張**に留める。

---

## 3. 用語

| 語 | 定義 |
|----|------|
| **Guest Moment** | スタッフが残す **構造化された 1 件のファクト**（カテゴリ必須、本文は短文） |
| **staff_note** | 既存 Timeline の **自由記述メモ**（非構造） |
| **新規 Guest（ナッジ対象）** | `isReturningGuest(guestId) === false` **かつ**、当該 Guest に紐づく **completed Stay が 0** |
| **プロフィールギャップ** | PO 承認カテゴリのうち、当該 Guest に **有効な Moment が 1 件もない** カテゴリ |
| **キャプチャプロンプト** | 滞在イベント（チェックイン等）に紐づく **「今日気づいたことは？」** のアプリ内 UI |

---

## 4. ファクトカテゴリ（草案 — PO 確認用）

> **ステータス: 草案**。実装前にオーナーが **採用・削除・改名** を確定する。カテゴリ数は **5〜8** を目安（現案は **7 + 任意の「その他」**）。

| `category_id` | 表示名 | なぜ含めるか | 記録例（スタッフ向け） |
|---------------|--------|--------------|------------------------|
| `food_drink` | 食事・飲み物 | 夕食・朝食・お酒の好みはリピート接客で即効性が高い | 「赤ワインより日本酒」「魚は好き、そば苦手」 |
| `room_bedding` | 部屋・寝具 | 部屋割・枕・温度は再訪時の安心感に直結 | 「枕は硬め」「部屋は涼しめ希望」 |
| `companions` | 同行・関係 | Batch β の人数・構成差分の前提（Guest グラフではなく文脈） | 「夫婦＋小学生の子」「今回はお一人」 |
| `trip_purpose` | 目的・記念日 | 声かけ・演出の入口。アレルギー超えの「気配り」 | 「金婚式旅行」「仕事の疲れ取り」 |
| `conversation_interests` | 会話・趣味 | 会話の糸口。AI 引用の核になりうる | 「釣り好き」「下田の歴史に興味」 |
| `avoid_dislikes` | 避けたい・苦手 | 踏んではいけない線（アレルギー以外の配慮） | 「大きな声は避けたい」「朝は話しかけないで」 |
| `service_style` | 接客の好み | 高級サービスの「距離感」 | 「会話多めより静かに過ごしたい」 |
| `other_notable` | その他の特記 | カテゴリに当てはまらない気づき用。**ナッジ対象からは除外可**（下記 Open Questions） | 「前回のお土産を喜んでくれた」 |

**クイックキャプチャ用プリセット（例・カテゴリごと 3〜5 個）**

- 実装時は `apps/web` に定数として保持（コード生成は Phase 1.5 実装時）。
- プリセット選択だけで保存可能（詳細行は任意）。

---

## 5. データモデル

### 5.1 方針（ADR 要約）

- **構造化ファクト** → `guest_moments` テーブル（正本）。
- **自由文** → 既存 `timeline_entries`（`entry_type = staff_note`）。
- **時系列 UI** → API が両方をマージして返す（§7）。

### 5.2 新規: `guest_moments`

| 属性 | 型 | 必須 | 説明 |
|------|-----|------|------|
| `id` | text (UUID) | Yes | |
| `guest_id` | text FK → guests | Yes | |
| `category_id` | text (enum) | Yes | §4 の `category_id` |
| `summary` | text | Yes | 表示用短文（目安 **80 字以内** UI、DB は 500 字上限） |
| `detail` | text | No | 任意の補足（500 字上限） |
| `preset_key` | text | No | 選択したプリセット ID（分析・UX 改善用） |
| `occurred_at` | ISO datetime | Yes | 気づきが生じた日時（デフォルト: 保存時・施設 TZ） |
| `recorded_at` | ISO datetime | Yes | |
| `created_by` | text | No | スタッフラベル（認証未連携時は `"staff"`） |
| `related_reservation_id` | text FK | No | 当該滞在の予約 |
| `related_stay_id` | text FK | No | 任意 |
| `supersedes_moment_id` | text FK | No | **訂正でない通常追記では null**。将来の「失効」用（Phase 1.5 では未使用可） |
| `visibility` | text | No | 将来用。Phase 1.5 は `normal` のみ |

**カテゴリごとの「最新」**

- 表示・ナッジ・Batch β は **`category_id` ごとに `occurred_at` が最も新しい 1 件**を「現在の理解」とする。
- 過去 Moment は Timeline 上は **履歴として残す**（削除しない）。

### 5.3 既存テーブル変更

| テーブル | 変更 |
|----------|------|
| `timeline_entries` | **スキーマ変更なし**（Phase 1.5）。`entry_type` に `guest_moment` を追加する案は **採用しない**（重複正本を避ける） |
| `guests` | 変更なし |
| `reservations` / `stays` | 変更なし（Batch β で `guest_count` 活用） |

### 5.4 新規: `capture_prompt_state`（アプリ内プロンプト用）

| 属性 | 型 | 必須 | 説明 |
|------|-----|------|------|
| `id` | text | Yes | |
| `guest_id` | text FK | Yes | |
| `reservation_id` | text FK | Yes | |
| `prompt_kind` | enum | Yes | `after_check_in` \| `after_dinner` \| `before_check_out` |
| `status` | enum | Yes | `pending` \| `completed` \| `dismissed` |
| `due_on` | date (facility) | Yes | 表示対象日 |
| `completed_at` | datetime | No | |
| `updated_at` | datetime | Yes | |

**生成ルール（草案）**

- Reservation が `linked` かつ `check_in_date === 今日` になったタイミングで `after_check_in` を `pending` 作成（**手動「チェックイン完了」ボタン**で生成してもよい — Open Questions）。
- `after_dinner` / `before_check_out` は施設設定で有効化時のみ生成。

### 5.5 マイグレーション

1. `guest_moments` テーブル追加（Drizzle migration）。
2. `capture_prompt_state` テーブル追加。
3. 既存 `timeline_entries` データは **移行しない**（自由メモのまま）。
4. ロールバック: 新テーブル drop のみ（Phase 1 データ無影響）。

---

## 6. API（REST 草案）

認証: 既存 `lan_ai_session` と同様に全ルートで必須。`dynamic = force-dynamic`。

| メソッド | パス | 説明 |
|----------|------|------|
| `GET` | `/api/guests/:id/moments` | Moment 一覧（新しい順）。クエリ: `category` 省略可 |
| `POST` | `/api/guests/:id/moments` | 作成。Body: `{ categoryId, summary, detail?, presetKey?, relatedReservationId?, occurredAt? }` |
| `GET` | `/api/guests/:id/profile-gaps` | ナッジ用: `{ isNewGuest, gaps: [{ categoryId, label }], recordedCount, targetCategoryCount }` |
| `GET` | `/api/guests/:id/timeline` | **拡張**: `entries` に `kind: "staff_note" \| "guest_moment"` と Moment 用フィールドを含む |
| `GET` | `/api/brief/today` | **拡張（任意）**: 到着行に `profileGapCount`（新規のみ） |
| `GET` | `/api/capture-prompts/pending` | 当日・ログインスタッフ向け未完了プロンプト一覧 |
| `POST` | `/api/capture-prompts/:id/complete` | 完了（Moment 1 件以上作成と連動、または「メモなしで完了」可 — Open Questions） |
| `POST` | `/api/capture-prompts/:id/dismiss` | 今日は見送り |

**バリデーション**

- `categoryId` は §4 確定リストに含まれること。
- `summary` 空禁止、長さ上限。
- Guest 存在・Reservation が当該 Guest に属すること（関連付け時）。

---

## 7. 画面責務とフロー

### 7.1 30 秒キャプチャ・ルール

| 原則 | 実装指針 |
|------|----------|
| 完璧な文章を求めない | プリセット 1 タップで保存完了を許可 |
| 3 タップ以内 | Brief/Summary からクイックキャプチャシート: **カテゴリ → プリセット（または 1 行）→ 保存** |
| 接客を中断させない | プロンプトは **非モーダル寄りのシート**、スキップ可能 |
| 上書き文化にしない | 同一カテゴリの再記録は **新規 Moment として追記** |

### 7.2 Guest Summary（拡張）

| 領域 | 内容 |
|------|------|
| **プロフィール（最新 Moment）** | カテゴリ別に最新 1 件をカード表示（空カテゴリは薄く表示） |
| **ギャップナッジ** | 新規 Guest: 「まだ記録していないこと」リスト + 各項目からクイックキャプチャへ |
| **クイックキャプチャバー** | 常時: カテゴリチップ列 |
| **AI 参考要約** | Phase 1 のまま。Moment 件数が少ないときは **既存スタブの文言を維持**（Batch β でゲート） |

### 7.3 Timeline（拡張）

- 時系列: `staff_note` + `guest_moment` を `occurred_at` でマージ。
- Moment 行は **カテゴリバッジ + summary** 表示。詳細は展開可。
- 下部: 従来の自由メモ入力（`staff_note`）を **残す**。

### 7.4 Today's Brief（軽量拡張）

- 到着行（新規のみ）: **ギャップ数バッジ**（例: 「未記録 3」）。タップで Summary へ。
- アレルギー・予約メモ表示（Phase 1 / PR #4）は **維持**（テーブルステークス）。

### 7.5 キャプチャプロンプト UI

| `prompt_kind` | いつ出すか（草案） | 文言例 |
|---------------|-------------------|--------|
| `after_check_in` | CI 当日、Summary または Brief 訪問時 | 「チェックインお疲れさまです。ひとこと残せますか？」 |
| `after_dinner` | **任意** CI 日の 19:00 以降初回訪問 | 「夕食のあと、気づいたことを残せますか？」 |
| `before_check_out` | **任意** CO 前日 or CO 当日朝 | 「お見送り前に、次回につながることを残せますか？」 |

完了条件: クイックキャプチャから **1 件以上 Moment 作成**、または明示スキップ（方針は Open Questions）。

### 7.6 ペルソナ別フロー

| ペルソナ | 典型フロー | 成功状態 |
|----------|------------|----------|
| **新人スタッフ** | Brief で新規到着 → Summary でギャップ確認 → プロンプト → プリセットで 1 件保存 | 「何を書けばいいか分かった」 |
| **ベテラン** | 接客後 Summary を開き、会話で得たことを該当カテゴリに 1 行 | 30 秒以内に保存 |
| **ゲスト（影響）** | 画面は見せない。体験は **次回の声かけ精度向上**（Batch β 以降） | 同一質問の繰り返しが減る（パイロット検証） |

---

## 8. ナッジロジック

### 8.1 対象

- `isNewGuest === true` のときのみ **ギャップリストを強調**。
- リピーターはギャップを **表示しない**（代わりに「前回からの最新 Moment」強調 — Batch β でリピートブリーフに移管）。

### 8.2 ギャップ算出

```text
targetCategories = PO確定カテゴリ（other_notable を含めるかは設定）
recordedCategories = guest_moments を category_id で distinct（有効行）
gaps = targetCategories - recordedCategories
```

### 8.3 表示強度

| 条件 | UI |
|------|-----|
| 新規 & gaps ≥ 1 | Summary 上部に **「まだ分かっていないこと（n）」** |
| 新規 & 全カテゴリ 1 件以上 | **「初回プロフィール記録済み」**（称賛ナッジ。入力義務は設けない） |
| 当日 CI 済み & プロンプト pending | Summary / Brief に **プロンプトバナー** |

### 8.4 騒がしさ制限

- 同一プロンプトは **1 日 1 回** バナー表示（dismiss 後は再表示しない）。
- メール・プッシュは Phase 1.5 に含めない。

---

## 9. Batch β へのデータ供給（仕様のみ・未実装）

| Batch β 機能 | Batch α が供給するもの |
|--------------|------------------------|
| リピート準備ブリーフ | `guest_moments` 最新 per category + Stay 履歴 |
| 同行・人数 | `companions` Moment + 予約 `guest_count`（β で比較 UI） |
| 出典付き AI | 各文に `moment_id` / `timeline entry id` を引用。**表示ゲート**: 有効 Moment **≥ 3 件**（閾値は ADR / PO で確定可） |
| 季節文脈 | AI プロンプトに `check_in_date` + 施設地域（下田）— β |

---

## 10. Acceptance Criteria

| ID | 条件 |
|----|------|
| M1 | 紐付け済み Guest で **7 カテゴリいずれか**に Moment を **POST** でき、GET で返る |
| M2 | 同一カテゴリに 2 件追記すると **両方保持**され、Summary では **最新のみ強調** |
| M3 | 新規 Guest で `profile-gaps` が未記録カテゴリを返す。1 件記録後、そのカテゴリは gaps から消える |
| M4 | クイックキャプチャ **プリセットのみ**で保存でき、所要操作が **3 タップ以内**（E2E 手順で確認） |
| M5 | Timeline API が staff_note と guest_moment を **時系列マージ**して返す |
| M6 | `after_check_in` プロンプトが CI 当日に **pending** となり、完了 or dismiss で `status` が更新される |
| M7 | 既存 `verify:all` が **壊れない**（回帰）。`verify:profiling` が M1–M6 をカバー |
| M8 | AI 要約は **既存挙動を維持**（Moment を入力に含めるのは Batch β） |

---

## 11. Verify プラン

| スクリプト | 内容 |
|------------|------|
| `npm run verify:profiling` | 専用 DB で Guest 作成 → Moment CRUD → gaps 断言 → capture_prompt 遷移 → timeline マージ件数 |
| CI | 実装 PR で `verify:all` に `verify:profiling` を追加 |

**手動（パイロット前）**

- 新人ペルソナ: 新規 1 名に対し CI 後 30 秒以内に 1 Moment。
- ベテラン: 自由メモと Moment の使い分けが説明できること。

---

## 12. 実装順（Batch α 実装時の参考）

| Step | 内容 |
|------|------|
| 10a | DB: `guest_moments`, `capture_prompt_state` |
| 10b | API: moments, profile-gaps, timeline マージ |
| 10c | Summary UI: クイックキャプチャ + ギャップ |
| 10d | プロンプト: pending API + Summary バナー |
| 10e | Brief バッジ（任意） |
| 10f | `verify:profiling` + CI |

---

## 13. Open Questions（オーナー確認）

| # | 質問 | デフォルト案 |
|----|------|--------------|
| OQ1 | §4 の **8 カテゴリ**でよいか。削る・統合・日本語ラベル変更は？ | 上表の 7 + other |
| OQ2 | `other_notable` を **ギャップナッジに含めるか** | 含めない（任意記録のみ） |
| OQ3 | チェックイン完了の **定義**（自動: CI 日 0 時 vs スタッフが「CI 完了」ボタン） | **手動ボタン**（誤プロンプト防止） |
| OQ4 | プロンプト **スキップ**を許すか。スキップは dismiss と同義か | dismiss 可、理由不要 |
| OQ5 | 夕食後・CO 前プロンプトを **パイロット初日から ON にするか** | チェックインのみ ON |
| OQ6 | 同一カテゴリの「最新」表示で **旧 Moment をゲストに見せる必要**はあるか（スタッフのみで可？） | スタッフのみ・Timeline で履歴可 |
| OQ7 | センシティブな内容（体調・家庭）を **特定カテゴリに限定**するか | 当面は全カテゴリ可、運用ルールで教育 |
| OQ8 | Batch β の AI ゲート **最小 Moment 件数（3）** でよいか | 3 件 |

---

## 14. 関連ドキュメント更新（本 PR）

- [docs/02_PRODUCT_DEFINITION.md](../docs/02_PRODUCT_DEFINITION.md) — 差別化の 1 段落
- [docs/09_ROADMAP.md](../docs/09_ROADMAP.md) — Phase 1.5 ポインタ
- [STATUS.md](../STATUS.md) — 次アクション
- [decision-log/20261201-structured-facts-vs-timeline.md](../decision-log/20261201-structured-facts-vs-timeline.md) — 構造化 vs 自由メモ

---

## 変更履歴

| 日付 | 内容 |
|------|------|
| 2026-12-02 | v0.1-draft 初版（Batch α 仕様のみ、コードなし） |