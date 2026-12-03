import type { HandoffPriority } from "@/db/schema";

export type InHouseSection = "in_house" | "arriving_today" | "departing_today";

export type InHouseHandoffSnippet = {
  id: string;
  body: string;
  priority: HandoffPriority;
  createdBy: string;
  recordedAt: string;
  acknowledgedAt: string | null;
};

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
  unackedActionCount: number;
  openInfoCount: number;
  handoffs: InHouseHandoffSnippet[];
};

export type InHouseBoard = {
  date: string;
  rows: InHouseGuestRow[];
};

export function sectionTitle(section: InHouseSection): string {
  switch (section) {
    case "in_house":
      return "館内滞在";
    case "arriving_today":
      return "本日到着";
    case "departing_today":
      return "本日出発";
  }
}