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
    q?: string;
  }>;
};

export default async function HomePage({ searchParams }: HomeProps) {
  const sp = await searchParams;
  const brief = buildTodaysBrief();
  const inHouseRows = buildInHouseBoard(brief.date).rows;
  const guests = listGuestsWithStats();
  const unresolved = listUnresolvedReservations();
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
        inHouseRows={inHouseRows}
        guestResults={guestResults}
        guestQuery={guestQuery}
        guestTotal={guests.length}
        reservationRows={reservationRows}
        unresolvedPreview={unresolved.slice(0, 8).map((r) => ({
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
