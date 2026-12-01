"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

export function StaffLogoutButton() {
  const router = useRouter();
  const [loading, setLoading] = useState(false);

  async function logout() {
    setLoading(true);
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/login");
    router.refresh();
  }

  return (
    <button
      type="button"
      disabled={loading}
      onClick={logout}
      className="text-sm text-zinc-500 underline hover:text-zinc-800 disabled:opacity-50"
    >
      {loading ? "…" : "ログアウト"}
    </button>
  );
}