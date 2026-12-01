import { isReturningGuest } from "@/lib/guests/repeat";
import { listStaysForGuest } from "@/lib/repositories/stays";

/** New guest for profiling nudges: not returning and no completed stays. */
export function isNewGuestForProfiling(guestId: string): boolean {
  if (isReturningGuest(guestId)) return false;
  const stays = listStaysForGuest(guestId);
  return !stays.some((s) => s.status === "completed");
}