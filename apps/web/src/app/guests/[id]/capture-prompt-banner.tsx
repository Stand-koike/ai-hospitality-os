"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

type Prompt = {
  id: string;
  promptKind: string;
};

export function CapturePromptBanner({
  prompt,
  guestId,
}: {
  prompt: Prompt;
  guestId: string;
}) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);

  async function dismiss() {
    setLoading(true);
    await fetch(`/api/capture-prompts/${prompt.id}/dismiss`, { method: "POST" });
    setLoading(false);
    router.refresh();
  }

  return (
    <div className="mt-4 rounded-lg border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-950">
      <p className="font-medium">チェックインお疲れさまです</p>
      <p className="mt-1">
        ひとこと、気づいたことを残せますか？下のクイックキャプチャから 30
        秒で保存できます。
      </p>
      <div className="mt-2 flex flex-wrap gap-2">
        <a
          href={`#profile-capture-${guestId}`}
          className="rounded bg-amber-800 px-3 py-1 text-xs text-white"
        >
          記録する
        </a>
        <button
          type="button"
          disabled={loading}
          onClick={dismiss}
          className="rounded border border-amber-400 px-3 py-1 text-xs text-amber-900"
        >
          今日は見送る
        </button>
      </div>
    </div>
  );
}