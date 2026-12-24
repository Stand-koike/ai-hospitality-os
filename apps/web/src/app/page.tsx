import { buildTodaysBrief } from "@/lib/brief/today";
import { buildInHouseBoard } from "@/lib/in-house/board";
import { listGuestsWithStats } from "@/lib/guests/stats";
import { listUnresolvedReservations } from "@/lib/repositories/reservations";
import { dynamic } from "@/lib/route-segment-config";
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
  }>;
};

export default async function HomePage({ searchParams }: HomeProps) {
  const sp = await searchParams;
  const brief = buildTodaysBrief();
  const inHouseRows = buildInHouseBoard(brief.date).rows;
  const guests = listGuestsWithStats();
  const unresolved = listUnresolvedReservations();

  return (
    <main>
      <TopShell
        brief={brief}
        initialSection={
          isTopSectionId(sp.section) ? sp.section : DEFAULT_TOP_SECTION_ID
        }
        inHouseRows={inHouseRows}
        guestPreview={guests.slice(0, 8).map((g) => ({
          id: g.id,
          displayName: g.displayName,
        }))}
        guestTotal={guests.length}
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
