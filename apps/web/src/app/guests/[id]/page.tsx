import Link from "next/link";
import { notFound } from "next/navigation";
import { getFacilityToday } from "@/lib/brief/timezone";
import { buildProfileGaps } from "@/lib/guests/profile-gaps";
import { buildGuestSummary } from "@/lib/guests/summary";
import { getCategoryDef } from "@/lib/moments/categories";
import { latestMomentsByCategory } from "@/lib/repositories/moments";
import { getCapturePromptForReservation } from "@/lib/repositories/capture-prompts";
import { listMergedTimelineForGuest } from "@/lib/timeline/merged";
import { dynamic } from "@/lib/route-segment-config";
import { AiSummarySection } from "./ai-summary-section";
import { ProfileGapsPanel } from "./profile-gaps-panel";
import { CapturePromptBanner } from "./capture-prompt-banner";
import { CheckInCompleteButton } from "./check-in-complete-button";
import { RepeatPrepSection } from "./repeat-prep-section";
import { PartyCompositionForm } from "./party-composition-form";
import { getPartyByReservationId } from "@/lib/repositories/party";
import { listHandoffForGuest } from "@/lib/repositories/handoff";
import { getGuestById } from "@/lib/repositories/guests";
import { formatFacilityDateTime } from "@/lib/time/format-facility";
import { HandoffPanel } from "./handoff-panel";
import { GuestClientShell } from "./guest-client-shell";
import { UnlinkReservationButton } from "./unlink-reservation-button";
import {
  guestCallName,
  proxyBookerLine,
} from "@/lib/guests/display-name";
import { buildGuestProfileDisplay } from "@/lib/guests/profile-display";
import { relatedReservationIdForCapture } from "@/lib/guests/capture-related-reservation";
import { buildConsolidatedSafetyLines } from "@/lib/guests/safety-display";
import {
  getSessionFromCookies,
  staffLabelFromSession,
} from "@/lib/auth/request-session";
import { isStaffAdmin } from "@/lib/auth/staff-admin";
import {
  hasConfirmedNoAllergies,
  listGuestAllergies,
  listPendingAllergyMomentMigrations,
} from "@/lib/repositories/guest-allergies";
import { GuestAllergySection } from "./guest-allergy-section";
import { GuestDietarySection } from "./guest-dietary-section";
import { AllergyMigrationBanner } from "./allergy-migration-banner";
import type { AllergenCode } from "@/lib/allergies/catalog";
import type { DietaryCode } from "@/lib/dietary/catalog";
import { listGuestDietaryRestrictions } from "@/lib/repositories/guest-dietary";

export { dynamic };

type Props = {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export default async function GuestDetailPage({ params, searchParams }: Props) {
  const { id } = await params;
  const sp = await searchParams;
  const prefillCode =
    typeof sp.allergen === "string" ? (sp.allergen as AllergenCode) : null;
  const prefillCodesRaw =
    typeof sp.allergens === "string"
      ? sp.allergens.split(",").filter(Boolean)
      : [];
  const prefillCodes = prefillCodesRaw as AllergenCode[];
  const prefillSeverity =
    typeof sp.severity === "string" &&
    ["life", "symptoms", "unknown"].includes(sp.severity)
      ? (sp.severity as "life" | "symptoms" | "unknown")
      : "unknown";
  const migrationMomentId =
    typeof sp.migration === "string" ? sp.migration : null;
  const allergyIntentKey = [
    sp.allergen,
    sp.allergens,
    sp.severity,
    sp.migration,
  ]
    .map((v) => (typeof v === "string" ? v : ""))
    .join("|");
  const prefillDietary =
    typeof sp.dietary === "string" ? (sp.dietary as DietaryCode) : null;
  const summary = buildGuestSummary(id);
  if (!summary) notFound();
  const guestRow = getGuestById(id);
  const currentForParty = summary.currentReservation;
  const partyRow =
    currentForParty?.id != null
      ? getPartyByReservationId(currentForParty.id)
      : null;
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

  const merged = listMergedTimelineForGuest(id);
  const current = summary.currentReservation;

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
  const proxyLine = proxyBookerLine(current);
  const profileDisplay = buildGuestProfileDisplay(id);
  const headerSafety = buildConsolidatedSafetyLines(id);
  const session = await getSessionFromCookies();
  const viewerIsAdmin = session
    ? isStaffAdmin(staffLabelFromSession(session))
    : false;

  return (
    <>
      <GuestClientShell />
    <main className="mx-auto max-w-2xl px-6 py-10">
      <Link href="/" className="text-sm text-blue-700 underline">
        ← 今日のブリーフ
      </Link>
      <Link href="/guests" className="ml-4 text-sm text-blue-700 underline">
        お客様一覧
      </Link>

      <header className="mt-3">
        <p className="text-sm font-medium text-zinc-500">お客様情報</p>
        <h1 className="text-2xl font-semibold">{callName}</h1>
        {proxyLine && (
          <p className="mt-1 text-sm text-zinc-600">{proxyLine}</p>
        )}
        {guestRow?.displayName &&
          guestRow.displayName.trim() !== summary.displayName.trim() && (
            <p className="mt-1 text-sm text-zinc-600">
              登録名: {guestRow.displayName}
            </p>
          )}
        <Link
          href={`/guests/${id}/capture`}
          className="mt-2 inline-block rounded-lg border border-zinc-400 px-4 py-2 text-sm touch-manipulation"
        >
          モバイルで記録
        </Link>
        <p className="mt-1 text-sm text-zinc-600">
          {summary.contactEmail ?? "—"} / {summary.contactPhone ?? "—"}
        </p>
        {headerSafety.length > 0 && (
          <ul className="mt-3 space-y-1 rounded-lg border border-red-200 bg-red-50/80 p-3 text-sm text-red-950">
            {headerSafety.map((line) => (
              <li key={line}>{line}</li>
            ))}
          </ul>
        )}
      </header>

      {pendingPrompt && (
        <CapturePromptBanner prompt={pendingPrompt} guestId={id} />
      )}

      <HandoffPanel
        guestId={id}
        reservationId={current?.id ?? null}
        initialNotes={listHandoffForGuest(id).map((n) => ({
          id: n.id,
          body: n.body,
          priority: n.priority,
          createdBy: n.createdBy,
          recordedAt: n.recordedAt,
          acknowledgedAt: n.acknowledgedAt,
          acknowledgedBy: n.acknowledgedBy,
        }))}
      />

      <RepeatPrepSection
        guestId={id}
        reservationId={current?.id ?? null}
      />

      <section className="mt-4" id="profile-capture">
        <ProfileGapsPanel
          guestId={id}
          gaps={{
            isNewGuest: gaps.isNewGuest,
            profileGapCount: gaps.profileGapCount,
            gaps: gaps.gaps,
          }}
          relatedReservationId={relatedReservationIdForCapture(
            id,
            current?.id ?? null,
          )}
          safetyLines={profileDisplay.safetyLines}
          unlinkReviewLines={profileDisplay.unlinkReviewLines}
          hiddenMoments={profileDisplay.hiddenMoments}
          latestByCategory={latestByCategory}
          viewerIsAdmin={viewerIsAdmin}
        />
      </section>

      <section className="mt-8 rounded-xl border border-zinc-200 bg-white p-4">
        <h2 className="font-medium text-zinc-800">今回の滞在</h2>
        {current ? (
          <>
          <dl className="mt-3 space-y-1 text-sm text-zinc-700">
            <div>
              <dt className="inline text-zinc-500">日程: </dt>
              <dd className="inline">
                {current.checkInDate} – {current.checkOutDate}
              </dd>
            </div>
            {summary.currentStayRoom && (
              <div>
                <dt className="inline text-zinc-500">部屋: </dt>
                <dd className="inline">{summary.currentStayRoom}</dd>
              </div>
            )}
            {current.source && (
              <div>
                <dt className="inline text-zinc-500">経路: </dt>
                <dd className="inline">{current.source}</dd>
              </div>
            )}
            {current.notes && (
              <div>
                <dt className="inline text-zinc-500">メモ: </dt>
                <dd className="inline">{current.notes}</dd>
              </div>
            )}
          </dl>
          <UnlinkReservationButton reservationId={current.id} />
          </>
        ) : (
          <p className="mt-2 text-sm text-zinc-500">紐付け済みの予約がありません。</p>
        )}
        {showCheckInButton && current && (
          <CheckInCompleteButton reservationId={current.id} />
        )}
        {current && (
          <PartyCompositionForm
            reservationId={current.id}
            initial={getPartyByReservationId(current.id) ?? null}
          />
        )}
      </section>

      <section className="mt-4 rounded-xl border border-zinc-200 bg-white p-4">
        <h2 className="font-medium text-zinc-800">滞在履歴</h2>
        <ul className="mt-3 space-y-1 text-sm text-zinc-700">
          <li>完了した滞在: {summary.completedStayCount} 回</li>
          <li>予定の滞在: {summary.plannedStayCount} 件</li>
          <li>
            直近のチェックアウト:{" "}
            {summary.lastCompletedCheckOut ?? "（まだなし）"}
          </li>
        </ul>
        {summary.completedStayCount > 0 && (
          <p className="mt-2 text-xs text-sky-800">
            リピートゲスト（過去に完了した滞在があります）
          </p>
        )}
      </section>

      <AiSummarySection guestId={id} />

      <section className="mt-4 rounded-xl border border-zinc-200 bg-white p-4">
        <h2 className="font-medium text-zinc-800">記録の時系列（直近）</h2>
        {merged.length === 0 ? (
          <p className="mt-3 text-sm text-zinc-500">まだメモはありません。</p>
        ) : (
          <ul className="mt-3 divide-y divide-zinc-100 text-sm">
            {merged.slice(-5).map((e) => (
              <li key={e.id} className="py-2">
                <time className="text-xs text-zinc-500">
                  {formatFacilityDateTime(e.occurredAt)}
                </time>
                {e.createdBy && (
                  <span className="ml-2 text-xs text-zinc-500">
                    · {e.createdBy}
                  </span>
                )}
                {e.kind === "guest_moment" ? (
                  <p className="mt-0.5 text-zinc-800">
                    <span className="mr-2 rounded bg-violet-100 px-1 text-xs text-violet-900">
                      {e.categoryLabel}
                    </span>
                    {e.unlinkReview ? (
                      <span className="mr-1 text-xs font-medium text-amber-900">
                        要確認（紐付け解除済みの予約で記録）
                      </span>
                    ) : null}
                    {e.summary}
                  </p>
                ) : (
                  <p className="mt-0.5 whitespace-pre-wrap text-zinc-800">
                    {e.body}
                  </p>
                )}
              </li>
            ))}
          </ul>
        )}
        {merged.length > 5 && (
          <Link
            href={`/guests/${id}/timeline`}
            className="mt-2 inline-block text-sm text-blue-700 underline"
          >
            すべての記録（{merged.length} 件）
          </Link>
        )}
        {merged.length <= 5 && merged.length > 0 && (
          <Link
            href={`/guests/${id}/timeline`}
            className="mt-2 inline-block text-sm text-blue-700 underline"
          >
            タイムラインを開く
          </Link>
        )}
      </section>

      <AllergyMigrationBanner
        guestId={id}
        pending={listPendingAllergyMomentMigrations(id)}
        viewerIsAdmin={viewerIsAdmin}
      />

      <GuestAllergySection
        guestId={id}
        initialAllergies={listGuestAllergies(id)}
        noneConfirmed={hasConfirmedNoAllergies(id)}
        openPrefill={{
          code: prefillCode,
          codes:
            prefillCodes.length > 0
              ? prefillCodes
              : prefillCode
                ? [prefillCode]
                : [],
          severity: prefillSeverity,
        }}
        intentKey={allergyIntentKey}
        sourceMomentId={migrationMomentId}
        viewerIsAdmin={viewerIsAdmin}
        partyMemberNames={partyMemberNames}
        linkedReservationId={current?.id ?? null}
      />

      <GuestDietarySection
        guestId={id}
        initialRestrictions={listGuestDietaryRestrictions(id)}
        openPrefill={prefillDietary}
      />
    </main>
    </>
  );
}