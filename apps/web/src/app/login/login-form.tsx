"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";

export function LoginForm() {
  const router = useRouter();
  const search = useSearchParams();
  const next = search.get("next") ?? "/";
  const [pin, setPin] = useState("");
  const [staffName, setStaffName] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    const res = await fetch("/api/auth/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ pin, staffName: staffName.trim() || undefined }),
    });
    setLoading(false);
    if (!res.ok) {
      const data = await res.json();
      setError(data.error ?? "ログインに失敗しました");
      return;
    }
    router.push(next);
    router.refresh();
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-4">
      <label className="text-sm">
        <span className="text-zinc-600">表示名（申し送り・記録に使用）</span>
        <input
          type="text"
          autoComplete="name"
          placeholder="例: 田中（夕食）"
          className="mt-1 w-full rounded-lg border border-zinc-300 px-3 py-2"
          value={staffName}
          onChange={(e) => setStaffName(e.target.value)}
        />
      </label>
      <label className="text-sm">
        <span className="text-zinc-600">スタッフ PIN</span>
        <input
          type="password"
          autoComplete="current-password"
          className="mt-1 w-full rounded-lg border border-zinc-300 px-3 py-2"
          value={pin}
          onChange={(e) => setPin(e.target.value)}
        />
      </label>
      <button
        type="submit"
        disabled={loading || !pin}
        className="rounded-lg bg-zinc-900 px-4 py-2 text-sm text-white disabled:opacity-40"
      >
        {loading ? "確認中…" : "ログイン"}
      </button>
      {error && <p className="text-sm text-red-600">{error}</p>}
    </form>
  );
}