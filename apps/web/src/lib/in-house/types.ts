export type InHouseSection = "in_house" | "arriving_today" | "departing_today";

export function sectionTitle(section: InHouseSection): string {
  switch (section) {
    case "in_house":
      return "館内";
    case "arriving_today":
      return "本日到着";
    case "departing_today":
      return "本日出発";
  }
}

export type InHouseGuestRow = {
  section: InHouseSection;
  guestId: string;
  reservationId: string;
  displayName: string;
  roomLabel: string | null;
  checkInDate: string;
  checkOutDate: string;
  hasSafetyFlag: boolean;
  safetyHint: string | null;
  safetyLines: string[];
  isRepeatGuest: boolean;
  /** 滞在目的（記録されている場合のみ） */
  purpose: string | null;
};

export type InHouseBoard = {
  date: string;
  rows: InHouseGuestRow[];
};