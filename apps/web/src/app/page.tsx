import { buildTodaysBrief } from "@/lib/brief/today";
import { guestCallName } from "@/lib/guests/display-name";
import { searchGuests } from "@/lib/guests/search";
import { listGuestsWithStats } from "@/lib/guests/stats";
import { buildInHouseBoard } from "@/lib/in-house/board";
import {
  listReservations,
  listUnresolvedReservations,
} from "@/lib/repositories/reservations";
import { getStayByReservationId } from "@/lib/repositories/stays";
import { dynamic } from "@/lib/route-segment-config";
import type { ReservationViewRow } from "./reservation-view";
import { TopShell } from "./top-shell";
import {
  DEFAULT_TOP_SECTION_ID,
  isTopSectionId,
} from "./top-sections";

export { dynamic };

type HomeProps = {
  searchParams: Promise<{
    notice?: string;
    guestId?: string;
    section?: string;
    view?: string;
    q?: string;
  }>;
};

export default async function HomePage({ searchParams }: HomeProps) {
  const sp = await searchParams;
  const brief = buildTodaysBrief();
  const inHouseRows = buildInHouseBoard(brief.date).rows;
  const guests = listGuestsWithStats();
  // 同一人物の確認に出す紐付け待ちは、本日の到着だけ・件数で切らない。
  // 候補が出ている予約は候補の行に出るため、こちらの行には含めない（同じ予約を2回出さない）
  const candidateIds = new Set(brief.identityCandidateReservationIds);
  const todaysUnresolved = listUnresolvedReservations().filter(
    (r) => r.checkInDate === brief.date && !candidateIds.has(r.id),
  );
  const guestQuery = sp.q ?? "";
  const guestResults = searchGuests(guestQuery);

  const reservationRows: ReservationViewRow[] = listReservations()
    .map((r) => {
      const linked = r.guestResolutionStatus === "linked" && r.guestId;
      return {
        id: r.id,
        displayName: linked
          ? guestCallName(r.guestId!, r)
          : r.bookerName,
        guestId: linked ? r.guestId : null,
        unresolved: !linked,
        checkInDate: r.checkInDate,
        checkOutDate: r.checkOutDate,
        roomLabel: r.roomLabel,
        purpose: getStayByReservationId(r.id)?.purpose?.trim() || null,
      };
    })
    .sort((a, b) => a.checkInDate.localeCompare(b.checkInDate));

  return (
    <main>
      <TopShell
        brief={brief}
        initialSection={
          isTopSectionId(sp.section) ? sp.section : DEFAULT_TOP_SECTION_ID
        }
        initialFull={sp.view === "full"}
        inHouseRows={inHouseRows}
        guestResults={guestResults}
        guestQuery={guestQuery}
        guestTotal={guests.length}
        reservationRows={reservationRows}
        todaysUnresolved={todaysUnresolved.map((r) => ({
          id: r.id,
          bookerName: r.bookerName,
          checkInDate: r.checkInDate,
          checkOutDate: r.checkOutDate,
          externalReservationId: r.externalReservationId,
        }))}
        notice={sp.notice}
      />
    </main>
  );
}
