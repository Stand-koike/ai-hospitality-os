import Link from "next/link";
import { notFound } from "next/navigation";
import { getFacilityToday } from "@/lib/brief/timezone";
import { buildProfileGaps } from "@/lib/guests/profile-gaps";
import {
  buildGuestSummary,
  listLinkedReservationsForGuest,
  resolveRecordReservation,
} from "@/lib/guests/summary";
import { getCategoryDef } from "@/lib/moments/categories";
import {
  latestMomentsByCategory,
  listMomentsForGuest,
} from "@/lib/repositories/moments";
import { getCapturePromptForReservation } from "@/lib/repositories/capture-prompts";
import { dynamic } from "@/lib/route-segment-config";
import { ProfileGapsPanel } from "../profile-gaps-panel";
import { CapturePromptBanner } from "../capture-prompt-banner";
import { CheckInCompleteButton } from "../check-in-complete-button";
import { PartyCompositionForm } from "../party-composition-form";
import { StayPurposeForm } from "../stay-purpose-form";
import { getPartyByReservationId } from "@/lib/repositories/party";
import { getStayByReservationId } from "@/lib/repositories/stays";
import { UnlinkReservationButton } from "../unlink-reservation-button";
import { guestCallName } from "@/lib/guests/display-name";
import { buildGuestProfileDisplay } from "@/lib/guests/profile-display";
import { relatedReservationIdForCapture } from "@/lib/guests/capture-related-reservation";
import {
  getSessionFromCookies,
  staffLabelFromSession,
} from "@/lib/auth/request-session";
import { isStaffAdmin } from "@/lib/auth/staff-admin";
import { listGuestAvoidances } from "@/lib/repositories/guest-avoid";
import { GuestAvoidSection } from "../guest-avoid-section";
import { TimelineNoteForm } from "../timeline-note-form";
import { returnLinkLabel, safeReturnPath } from "@/lib/return-path";

export { dynamic };

type Props = {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ reservationId?: string; from?: string }>;
};

function reservationLabel(r: {
  checkInDate: string;
  checkOutDate: string;
  externalReservationId: string;
  roomLabel: string | null;
}): string {
  const room = r.roomLabel ? ` ・ ${r.roomLabel}` : "";
  return `${r.checkInDate} – ${r.checkOutDate}${room}（予約ID: ${r.externalReservationId}）`;
}

export default async function GuestRecordPage({ params, searchParams }: Props) {
  const { id } = await params;
  const sp = await searchParams;
  const summary = buildGuestSummary(id);
  if (!summary) notFound();

  const linkedReservations = listLinkedReservationsForGuest(id);
  // 扱っている予約は明示指定を最優先する（同じお客様の別予約を対象にしない）
  const current = resolveRecordReservation(id, sp.reservationId ?? null);
  const captureReservationId = relatedReservationIdForCapture(
    id,
    current?.id ?? null,
  );
  const partyRow =
    current?.id != null ? getPartyByReservationId(current.id) : null;
  const partyMemberNames = (partyRow?.memberNames ?? "")
    .split(/[、,\n]/)
    .map((s) => s.trim())
    .filter(Boolean);

  const today = getFacilityToday();
  const gaps = buildProfileGaps(id);
  const latestMap = latestMomentsByCategory(id);
  const latestByCategory = [...latestMap.entries()].map(([categoryId, m]) => ({
    categoryId,
    label: getCategoryDef(categoryId)?.label ?? categoryId,
    summary: m.summary,
    createdBy: m.createdBy,
    recordedAt: m.recordedAt,
  }));
  const recordedPresetKeys = listMomentsForGuest(id)
    .map((m) => m.presetKey)
    .filter((key): key is string => Boolean(key));

  let pendingPrompt: { id: string; promptKind: string } | null = null;
  let showCheckInButton = false;
  if (current?.guestId && current.checkInDate === today) {
    const existing = getCapturePromptForReservation(
      id,
      current.id,
      "after_check_in",
      today,
    );
    if (!existing) {
      showCheckInButton = true;
    } else if (existing.status === "pending") {
      pendingPrompt = { id: existing.id, promptKind: existing.promptKind };
    }
  }

  const callName = guestCallName(id, current);
  const profileDisplay = buildGuestProfileDisplay(id);
  const session = await getSessionFromCookies();
  const viewerIsAdmin = session
    ? isStaffAdmin(staffLabelFromSession(session))
    : false;

  const returnTo = safeReturnPath(sp.from);
  return (
    <main className="mx-auto max-w-2xl px-6 py-10">
      <Link
        href={returnTo ?? `/guests/${id}`}
        className="text-sm text-blue-700 underline"
      >
        {returnLinkLabel(returnTo, "← お客様情報（見る）")}
      </Link>
      <header className="mt-3">
        <p className="text-sm font-medium text-zinc-500">記録・編集</p>
        <h1 className="text-2xl font-semibold">{callName}</h1>
        <p className="mt-1 text-sm text-zinc-600">
          入力はすべてこの画面です。閲覧はお客様情報に戻ります。
        </p>
      </header>

      {pendingPrompt && (
        <CapturePromptBanner prompt={pendingPrompt} guestId={id} />
      )}

      <section className="mt-4 rounded-xl border border-zinc-200 bg-white p-4">
        <h2 className="font-medium text-zinc-800">対象の予約と滞在目的</h2>
        <p className="mt-1 text-xs text-zinc-500">
          滞在目的は、選んだ対象の予約に入ります。未来の予約の目的も、ここで対象を切り替えて入れてください。
        </p>
        {linkedReservations.length > 1 && (
          <div className="mt-2">
            <p className="text-xs text-zinc-600">
              このお客様には予約が {linkedReservations.length} 件あります。記録と紐付け解除の対象にする予約を選んでください。
            </p>
            <ul className="mt-2 flex flex-wrap gap-2">
              {linkedReservations.map((r) => {
                const selected = current?.id === r.id;
                return (
                  <li key={r.id}>
                    <Link
                      href={`/guests/${id}/record?reservationId=${r.id}`}
                      aria-current={selected ? "true" : undefined}
                      className={`inline-block rounded-full border px-3 py-1.5 text-xs ${
                        selected
                          ? "border-zinc-900 bg-zinc-900 font-semibold text-white"
                          : "border-zinc-300 bg-white text-zinc-700"
                      }`}
                    >
                      {selected ? "対象中： " : ""}
                      {reservationLabel(r)}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
        )}
        {current ? (
          <>
            <p className="mt-2 text-sm text-zinc-700">
              対象の予約: {reservationLabel(current)}
            </p>
            {showCheckInButton && (
              <CheckInCompleteButton reservationId={current.id} />
            )}
            <StayPurposeForm
              reservationId={current.id}
              reservationLabel={reservationLabel(current)}
              initialPurpose={getStayByReservationId(current.id)?.purpose ?? null}
            />
            <PartyCompositionForm
              reservationId={current.id}
              initial={getPartyByReservationId(current.id) ?? null}
            />
            <UnlinkReservationButton
              reservationId={current.id}
              reservationLabel={reservationLabel(current)}
            />
          </>
        ) : (
          <p className="mt-2 text-sm text-zinc-500">
            紐付け済みの予約がありません。
          </p>
        )}
      </section>

      <section className="mt-4" id="profile-capture">
        <ProfileGapsPanel
          guestId={id}
          gaps={{
            isNewGuest: gaps.isNewGuest,
            profileGapCount: gaps.profileGapCount,
            gaps: gaps.gaps,
          }}
          relatedReservationId={captureReservationId}
          safetyLines={profileDisplay.safetyLines}
          latestByCategory={latestByCategory}
          recordedPresetKeys={recordedPresetKeys}
        />
      </section>

      <GuestAvoidSection
        guestId={id}
        initialAvoidances={listGuestAvoidances(id)}
        viewerIsAdmin={viewerIsAdmin}
        partyMemberNames={partyMemberNames}
        allowEdit
        relatedReservationId={captureReservationId}
      />

      <section className="mt-4 rounded-xl border border-zinc-200 bg-white p-4">
        <h2 className="font-medium text-zinc-800">時系列メモ</h2>
        <TimelineNoteForm
          guestId={id}
          relatedReservationId={captureReservationId}
        />
      </section>
    </main>
  );
}
