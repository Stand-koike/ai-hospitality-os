import Link from "next/link";
import { notFound } from "next/navigation";
import { getReservationById } from "@/lib/repositories/reservations";
import { getStayByReservationId } from "@/lib/repositories/stays";
import { getPartyByReservationId } from "@/lib/repositories/party";
import { recordsForStay } from "@/lib/guests/stay-history";
import { guestCallName } from "@/lib/guests/display-name";
import { dynamic } from "@/lib/route-segment-config";
import { PartyCompositionRead } from "../../party-composition-read";
import { formatFacilityDateTime } from "@/lib/time/format-facility";
import {
  returnLinkLabel,
  safeReturnPath,
  selfPath,
  withReturnPath,
} from "@/lib/return-path";

export { dynamic };

type Props = {
  params: Promise<{ id: string; reservationId: string }>;
  searchParams: Promise<{ from?: string }>;
};

export default async function GuestStayPage({ params, searchParams }: Props) {
  const { id, reservationId } = await params;
  const sp = await searchParams;
  const returnTo = safeReturnPath(sp.from);
  const self = selfPath(
    `/guests/${id}/stays/${reservationId}`,
    returnTo,
  );
  const reservation = getReservationById(reservationId);
  if (!reservation || reservation.guestId !== id) notFound();

  const stay = getStayByReservationId(reservationId);
  const party = getPartyByReservationId(reservationId);
  const records = recordsForStay(
    id,
    reservationId,
    reservation.checkInDate,
    reservation.checkOutDate,
  );
  const callName = guestCallName(id, reservation);

  return (
    <main className="mx-auto max-w-2xl px-6 py-10">
      <Link
        href={returnTo ?? `/guests/${id}`}
        className="text-sm text-blue-700 underline"
      >
        {returnLinkLabel(returnTo, "← お客様情報")}
      </Link>
      <header className="mt-3">
        <p className="text-sm font-medium text-zinc-500">滞在の記録</p>
        <h1 className="text-2xl font-semibold">{callName}</h1>
        <p className="mt-1 text-lg font-medium text-zinc-900">
          {reservation.checkInDate} – {reservation.checkOutDate}
        </p>
        {stay?.purpose && (
          <p className="mt-2 text-sm text-zinc-800">目的: {stay.purpose}</p>
        )}
        {reservation.roomLabel && (
          <p className="mt-1 text-sm text-zinc-600">部屋: {reservation.roomLabel}</p>
        )}
      </header>

      <section className="mt-6 rounded-xl border border-zinc-200 bg-white p-4">
        <h2 className="font-medium text-zinc-800">同行</h2>
        <PartyCompositionRead party={party ?? null} />
      </section>

      <section className="mt-4 rounded-xl border border-zinc-200 bg-white p-4">
        <h2 className="font-medium text-zinc-800">この滞在の記録</h2>
        {records.length === 0 ? (
          <p className="mt-3 text-sm text-zinc-500">この滞在の記録はまだありません。</p>
        ) : (
          <ul className="mt-3 divide-y divide-zinc-100 text-sm">
            {records.map((e) => (
              <li key={`${e.kind}-${e.id}`} className="py-3">
                {e.kind === "guest_moment" ? (
                  <p className="text-zinc-800">
                    <span className="mr-2 rounded bg-violet-100 px-1.5 py-0.5 text-xs text-violet-900">
                      {e.categoryLabel}
                    </span>
                    {e.summary}
                  </p>
                ) : (
                  <p className="whitespace-pre-wrap text-zinc-800">{e.body}</p>
                )}
                <p className="mt-1 text-[11px] text-zinc-500">
                  {formatFacilityDateTime(e.occurredAt)}
                  {e.createdBy ? ` · ${e.createdBy}` : ""}
                </p>
              </li>
            ))}
          </ul>
        )}
        <Link
          href={withReturnPath(
            `/guests/${id}/record?reservationId=${reservationId}`,
            self,
          )}
          className="mt-3 inline-block text-sm text-blue-700 underline"
        >
          記録・編集する
        </Link>
      </section>
    </main>
  );
}
