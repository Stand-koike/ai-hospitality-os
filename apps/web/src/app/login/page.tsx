import { Suspense } from "react";
import { LoginForm } from "./login-form";

export default function LoginPage() {
  return (
    <main className="mx-auto flex min-h-dvh max-w-sm flex-col justify-center px-6 py-10">
      <header>
        <p className="text-sm font-medium text-zinc-500">藍 ai</p>
        <h1 className="mt-1 text-2xl font-semibold">スタッフログイン</h1>
        <p className="mt-2 text-sm text-zinc-600">
          施設共有の PIN でサインインします。
        </p>
      </header>
      <div className="mt-8 rounded-xl border border-zinc-200 bg-white p-5">
        <Suspense fallback={<p className="text-sm text-zinc-500">読み込み中…</p>}>
          <LoginForm />
        </Suspense>
      </div>
    </main>
  );
}