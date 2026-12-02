import Link from "next/link";
import {
  getSessionFromCookies,
  staffLabelFromSession,
} from "@/lib/auth/request-session";
import { buildUnreadFeed } from "@/lib/handoff/unread-feed";
import { dynamic } from "@/lib/route-segment-config";
import { ShiftControls } from "./shift-controls";

export { dynamic };

export default async function ShiftPage() {
  const session = await getSessionFromCookies();
  const staffName = staffLabelFromSession(session);
  const feed = buildUnreadFeed({
    staffName,
    shiftStartedAt: session?.shiftStartedAt,
  });

  return (
    <main className="mx-auto flex max-w-2xl flex-col gap-6 px-6 py-10">
      <header>
        <p className="text-sm text-zinc-500">
          <Link href="/" className="underline">
            Brief
          </Link>
          {" · "}
          <Link href="/in-house" className="underline">
            館内のお客様
          </Link>
        </p>
        <h1 className="mt-2 text-2xl font-semibold">シフト申し送り</h1>
        <p className="mt-1 text-sm text-zinc-500">
          前回の自分のシフト以降、他担当が記録した内容
        </p>
      </header>
      <ShiftControls
        staffName={staffName}
        since={feed.since}
        items={feed.items}
      />
    </main>
  );
}