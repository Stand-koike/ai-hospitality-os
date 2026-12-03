import Link from "next/link";
import {
  getSessionFromCookies,
  staffLabelFromSession,
} from "@/lib/auth/request-session";
import { buildTodaysBrief } from "@/lib/brief/today";
import { countUnread } from "@/lib/read/unread-feed";
import { dynamic } from "@/lib/route-segment-config";
import { StaffLogoutButton } from "./staff-logout-button";
import { BriefSections } from "./brief-section";

export { dynamic };

type HomeProps = {
  searchParams: Promise<{
    notice?: string;
    guestId?: string;
    review?: string;
  }>;
};

export default async function HomePage({ searchParams }: HomeProps) {
  const sp = await searchParams;
  const notice = sp.notice;
  const reviewGuestId = sp.guestId;
  const reviewCount = sp.review ? Number(sp.review) : 0;
  const brief = buildTodaysBrief();
  const session = await getSessionFromCookies();
  const staffName = staffLabelFromSession(session);
  const unreadCount = countUnread(staffName);

  return (
    <main className="mx-auto flex max-w-2xl flex-col gap-8 px-6 py-10">
      <header>
        <p className="text-sm font-medium text-zinc-500">藍 ai</p>
        <h1 className="mt-1 text-2xl font-semibold tracking-tight">
          今日のブリーフ
        </h1>
        <p className="mt-1 text-sm text-zinc-500">{brief.date}</p>
        {brief.allergyMigrationPendingTotal > 0 && (
          <p className="mt-1 text-sm text-orange-900">
            移し替え待ち 合計 {brief.allergyMigrationPendingTotal} 件
          </p>
        )}
      </header>

      {notice === "unlinked" && (
        <p
          className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-900"
          role="status"
        >
          紐付けを外しました。
          {reviewCount > 0 && reviewGuestId ? (
            <>
              {" "}
              要確認の記録が {reviewCount} 件あります。{" "}
              <Link
                className="font-medium text-emerald-950 underline"
                href={`/guests/${reviewGuestId}`}
              >
                お客様ページで確認
              </Link>
            </>
          ) : null}
        </p>
      )}
      <BriefSections brief={brief} unreadCount={unreadCount} />

      <nav className="rounded-xl border border-zinc-200 bg-white p-4 text-sm">
        <h2 className="font-medium text-zinc-700">その他</h2>
        <ul className="mt-2 flex flex-wrap gap-x-4 gap-y-1">
          {unreadCount > 0 && (
            <li>
              <Link className="text-blue-700 underline" href="/unread">
                未読（{unreadCount}）
              </Link>
            </li>
          )}
          <li>
            <Link className="text-blue-700 underline" href="/in-house">
              館内のお客様
            </Link>
          </li>
          <li>
            <Link className="text-blue-700 underline" href="/import">
              取り込み
            </Link>
          </li>
          <li>
            <Link className="text-blue-700 underline" href="/resolution">
              同一人物の確認
            </Link>
          </li>
          <li>
            <Link className="text-blue-700 underline" href="/guests">
              お客様一覧
            </Link>
          </li>
          <li>
            <StaffLogoutButton />
          </li>
        </ul>
      </nav>
    </main>
  );
}
