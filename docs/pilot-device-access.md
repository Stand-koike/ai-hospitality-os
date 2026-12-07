# ピロット — スマホ・タブレットからいつでも試す

**対象**: [apps/web](../apps/web/)（ならいの風ピロット）  
**前提**: 同一 Web。端末の役割は [device-strategy ADR](../decision-log/20261001-device-strategy-phase1.md)（メイン＝タブレット/PC、スマホ＝Brief 確認・記録中心）。

---

## 1. いちばん現実的 — 施設内 Wi‑Fi（常時起動 PC）

施設の LAN に **常時つけておく小さな PC / Mac** でアプリを動かし、タブレット・スマホのブラウザから同じ URL を開く方法です。**SQLite のデータもそのマシンに残る**ため、ピロット運用に合います。

### 手順（開発・試験用・HTTP）

```bash
cd apps/web
cp .env.example .env   # 初回のみ。PIN と AUTH_SESSION_SECRET を設定
npm ci
npm run db:migrate
npm run dev:lan          # 0.0.0.0:3000 で待ち受け
```

1. サーバー PC の LAN IP を確認（例: `192.168.1.50`）。
2. タブレット / スマホを **同じ Wi‑Fi** に接続。
3. ブラウザで `http://192.168.1.50:3000/login` を開き、共有 PIN でログイン。
4. **ホーム画面に追加**（ブックマーク / 「ホーム画面に追加」）すると、いつでもワンタップで開けます。

> `dev:lan` は `NODE_ENV=development` のため **HTTP でもログイン cookie が有効**です。現場でのお試し向け。

### 本番常駐（`npm run build` → `start:lan`）の注意

`npm run start` では cookie に **Secure** が付きます（HTTPS 必須）。LAN の生 HTTP ではログインできないことがあります。

| 目的 | 推奨 |
|------|------|
| 手元・店内での試験 | `npm run dev:lan` |
| 常時本番モード | **HTTPS**（下記 §2）＋ `start:lan` |

### ファイアウォール

サーバー PC で **TCP 3000** を LAN 内のみ許可してください（ルーターからインターネットに 3000 を開けないこと）。

---

## 2. 外出先からも開きたい（いつでも・どこでも）

SQLite を維持したまま外から触るには、**TLS 付きの公開 URL** が必要です（本番 cookie のため）。

| 方式 | 概要 |
|------|------|
| **小型 VPS**（推奨の整理） | 1 台に Node + `data/app.db` + リバースプロキシ（Caddy 等）で HTTPS。ドメインまたは固定 IP |
| **Tailscale** | 施設 PC を tailnet に入れ、携帯に Tailscale アプリ。HTTPS サブドメイン or MagicDNS |
| **Cloudflare Tunnel** | 自宅/施設の PC からトンネル。HTTPS 終端は Cloudflare |

環境変数（本番）: `STAFF_ACCESS_PIN`, `AUTH_SESSION_SECRET`, `STAFF_ADMIN_NAMES` — [apps/web/.env.example](../apps/web/.env.example)

**Grok Build の publish-app** は手軽ですが、現行実装は **ファイル SQLite** 前提です。ホスティング先でディスクが永続しないとデータが消えるため、**本格の「いつでも」運用は VPS 等 + SQLite（または将来 Postgres 移行）を想定**してください。

---

## 3. 端末ごとに何を試すか

| 端末 | 試すこと |
|------|----------|
| **タブレット / PC** | Brief・Import・**Resolution**・Guest 閲覧/記録・ねっぱん CSV |
| **スマホ** | Brief・館内一覧・`/guests/.../capture` など **記録・短文**（Resolution の確定はメイン端末推奨） |

レイアウトはレスポンシブですが、複雑な操作はタブレット横幅を推奨します。

---

## 4. デモデータ

```bash
cd apps/web
npm run seed:recognition-pilot
```

取り込み・Resolution・リピート表示の動作確認用（本番 DB では使わないでください）。

---

## 5. 動作確認（サーバー側）

```bash
cd apps/web
npm run verify:all
```

---

## 6. トラブル

| 症状 | 対処 |
|------|------|
| スマホから IP に繋がらない | 同一 Wi‑Fi / ゲスト Wi‑Fi の端末間隔離を確認 |
| ログインできない（本番 start） | HTTPS か、`dev:lan` に切り替え |
| 毎回データが空 | 別マシンで起動している、または DB パス `DATABASE_URL` が違う |