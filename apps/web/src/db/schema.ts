import { sqliteTable, text, integer, index, uniqueIndex } from "drizzle-orm/sqlite-core";

export const importSources = ["manual", "csv_import", "table_import"] as const;
export type ImportSource = (typeof importSources)[number];

export const resolutionStatuses = ["unresolved", "linked", "reconfirm"] as const;
export type ResolutionStatus = (typeof resolutionStatuses)[number];

export const stayStatuses = ["planned", "completed", "cancelled"] as const;
export type StayStatus = (typeof stayStatuses)[number];

export const timelineEntryTypes = ["staff_note"] as const;
export type TimelineEntryType = (typeof timelineEntryTypes)[number];

export const repeatMatchStatuses = ["pending", "confirmed_same", "confirmed_different"] as const;
export type RepeatMatchStatus = (typeof repeatMatchStatuses)[number];

export const guests = sqliteTable("guests", {
  id: text("id").primaryKey(),
  displayName: text("display_name").notNull(),
  nameKana: text("name_kana"),
  nameAliases: text("name_aliases"),
  preferredCallName: text("preferred_call_name"),
  contactEmail: text("contact_email"),
  contactPhone: text("contact_phone"),
  createdAt: text("created_at").notNull(),
  updatedAt: text("updated_at").notNull(),
});

export const reservations = sqliteTable(
  "reservations",
  {
    id: text("id").primaryKey(),
    externalReservationId: text("external_reservation_id").notNull(),
    bookerName: text("booker_name").notNull(),
    checkInDate: text("check_in_date").notNull(),
    checkOutDate: text("check_out_date").notNull(),
    contactEmail: text("contact_email"),
    contactPhone: text("contact_phone"),
    guestNameKana: text("guest_name_kana"),
    guestCount: integer("guest_count"),
    roomLabel: text("room_label"),
    source: text("source"),
    bookedAt: text("booked_at"),
    notes: text("notes"),
    importSource: text("import_source").notNull().$type<ImportSource>(),
    importedAt: text("imported_at").notNull(),
    importBatchId: text("import_batch_id"),
    guestResolutionStatus: text("guest_resolution_status")
      .notNull()
      .$type<ResolutionStatus>(),
    guestId: text("guest_id").references(() => guests.id),
    identitySnapshotAtLink: text("identity_snapshot_at_link"),
  },
  (t) => [
    uniqueIndex("reservations_external_id_unique").on(t.externalReservationId),
    index("reservations_guest_id_idx").on(t.guestId),
  ],
);

export const guestMergeLog = sqliteTable("guest_merge_log", {
  id: text("id").primaryKey(),
  keepGuestId: text("keep_guest_id")
    .notNull()
    .references(() => guests.id),
  mergedGuestId: text("merged_guest_id").notNull(),
  reservationId: text("reservation_id").references(() => reservations.id),
  decidedBy: text("decided_by").notNull(),
  decidedAt: text("decided_at").notNull(),
  detailJson: text("detail_json"),
});

export const repeatMatchDecisionLog = sqliteTable(
  "repeat_match_decision_log",
  {
    id: text("id").primaryKey(),
    reservationId: text("reservation_id")
      .notNull()
      .references(() => reservations.id),
    candidateGuestId: text("candidate_guest_id"),
    action: text("action").notNull(),
    decidedBy: text("decided_by").notNull(),
    decidedAt: text("decided_at").notNull(),
    detailJson: text("detail_json"),
  },
  (t) => [index("repeat_match_decision_reservation_idx").on(t.reservationId)],
);

export const repeatMatchSuggestions = sqliteTable("repeat_match_suggestions", {
  reservationId: text("reservation_id")
    .primaryKey()
    .references(() => reservations.id),
  candidateGuestId: text("candidate_guest_id")
    .notNull()
    .references(() => guests.id),
  score: integer("score").notNull(),
  reasonsJson: text("reasons_json").notNull(),
  status: text("status").notNull().$type<RepeatMatchStatus>().default("pending"),
  decidedBy: text("decided_by"),
  decidedAt: text("decided_at"),
  createdAt: text("created_at").notNull(),
  updatedAt: text("updated_at").notNull(),
});

export const stays = sqliteTable(
  "stays",
  {
    id: text("id").primaryKey(),
    guestId: text("guest_id")
      .notNull()
      .references(() => guests.id),
    reservationId: text("reservation_id")
      .notNull()
      .references(() => reservations.id),
    checkInDate: text("check_in_date").notNull(),
    checkOutDate: text("check_out_date").notNull(),
    status: text("status").notNull().$type<StayStatus>(),
    createdAt: text("created_at").notNull(),
    updatedAt: text("updated_at").notNull(),
  },
  (t) => [
    index("stays_guest_id_idx").on(t.guestId),
    index("stays_reservation_id_idx").on(t.reservationId),
  ],
);

export const momentCategories = [
  "food_drink",
  "room_bedding",
  "companions",
  "trip_purpose",
  "conversation_interests",
  "avoid_dislikes",
  "health_allergy",
  "service_style",
  "other_notable",
] as const;
export type MomentCategoryId = (typeof momentCategories)[number];

export const capturePromptKinds = ["after_check_in"] as const;
export type CapturePromptKind = (typeof capturePromptKinds)[number];

export const capturePromptStatuses = ["pending", "completed", "dismissed"] as const;
export type CapturePromptStatus = (typeof capturePromptStatuses)[number];

export const guestMoments = sqliteTable(
  "guest_moments",
  {
    id: text("id").primaryKey(),
    guestId: text("guest_id")
      .notNull()
      .references(() => guests.id),
    categoryId: text("category_id").notNull().$type<MomentCategoryId>(),
    summary: text("summary").notNull(),
    detail: text("detail"),
    presetKey: text("preset_key"),
    occurredAt: text("occurred_at").notNull(),
    recordedAt: text("recorded_at").notNull(),
    createdBy: text("created_by"),
    relatedReservationId: text("related_reservation_id").references(
      () => reservations.id,
    ),
    relatedStayId: text("related_stay_id").references(() => stays.id),
    supersedesMomentId: text("supersedes_moment_id"),
    visibility: text("visibility").notNull().default("normal"),
    subjectWho: text("subject_who"),
  },
  (t) => [
    index("guest_moments_guest_id_idx").on(t.guestId),
    index("guest_moments_category_idx").on(t.guestId, t.categoryId),
  ],
);

export const prepChecklistItems = sqliteTable(
  "prep_checklist_items",
  {
    id: text("id").primaryKey(),
    reservationId: text("reservation_id")
      .notNull()
      .references(() => reservations.id),
    guestId: text("guest_id")
      .notNull()
      .references(() => guests.id),
    label: text("label").notNull(),
    sourceMomentId: text("source_moment_id")
      .notNull()
      .references(() => guestMoments.id),
    sourceExcerpt: text("source_excerpt").notNull(),
    sortOrder: integer("sort_order").notNull().default(0),
    checkedAt: text("checked_at"),
    checkedBy: text("checked_by"),
    createdAt: text("created_at").notNull(),
  },
  (t) => [index("prep_checklist_reservation_idx").on(t.reservationId)],
);

export const reservationParty = sqliteTable(
  "reservation_party",
  {
    id: text("id").primaryKey(),
    reservationId: text("reservation_id")
      .notNull()
      .references(() => reservations.id)
      .unique(),
    guestId: text("guest_id")
      .notNull()
      .references(() => guests.id),
    adultsCount: integer("adults_count").notNull().default(2),
    childrenCount: integer("children_count").notNull().default(0),
    relationshipLabel: text("relationship_label"),
    memberNames: text("member_names"),
    recordedAt: text("recorded_at").notNull(),
    updatedAt: text("updated_at").notNull(),
  },
  (t) => [
    index("reservation_party_guest_idx").on(t.guestId),
    uniqueIndex("reservation_party_reservation_idx").on(t.reservationId),
  ],
);

export const capturePromptState = sqliteTable(
  "capture_prompt_state",
  {
    id: text("id").primaryKey(),
    guestId: text("guest_id")
      .notNull()
      .references(() => guests.id),
    reservationId: text("reservation_id")
      .notNull()
      .references(() => reservations.id),
    promptKind: text("prompt_kind").notNull().$type<CapturePromptKind>(),
    status: text("status").notNull().$type<CapturePromptStatus>(),
    dueOn: text("due_on").notNull(),
    completedAt: text("completed_at"),
    updatedAt: text("updated_at").notNull(),
  },
  (t) => [
    index("capture_prompt_guest_idx").on(t.guestId),
    uniqueIndex("capture_prompt_unique_idx").on(
      t.guestId,
      t.reservationId,
      t.promptKind,
      t.dueOn,
    ),
  ],
);

export const handoffPriorities = ["action_required", "info"] as const;
export type HandoffPriority = (typeof handoffPriorities)[number];

export const readItemKinds = ["handoff", "moment"] as const;
export type ReadItemKind = (typeof readItemKinds)[number];

export const staffProfiles = sqliteTable("staff_profiles", {
  staffName: text("staff_name").primaryKey(),
  firstLoginAt: text("first_login_at").notNull(),
  updatedAt: text("updated_at").notNull(),
});

export const staffReadMarks = sqliteTable(
  "staff_read_marks",
  {
    staffName: text("staff_name").notNull(),
    itemKind: text("item_kind").notNull().$type<ReadItemKind>(),
    itemId: text("item_id").notNull(),
    readAt: text("read_at").notNull(),
  },
  (t) => [
    index("staff_read_marks_staff_idx").on(t.staffName),
  ],
);

export const handoffNotes = sqliteTable(
  "handoff_notes",
  {
    id: text("id").primaryKey(),
    guestId: text("guest_id")
      .notNull()
      .references(() => guests.id),
    reservationId: text("reservation_id").references(() => reservations.id),
    body: text("body").notNull(),
    priority: text("priority").notNull().$type<HandoffPriority>(),
    createdBy: text("created_by").notNull(),
    recordedAt: text("recorded_at").notNull(),
    acknowledgedAt: text("acknowledged_at"),
    acknowledgedBy: text("acknowledged_by"),
  },
  (t) => [
    index("handoff_guest_idx").on(t.guestId),
    index("handoff_pending_idx").on(t.priority, t.acknowledgedAt),
  ],
);

export const timelineEntries = sqliteTable(
  "timeline_entries",
  {
    id: text("id").primaryKey(),
    guestId: text("guest_id")
      .notNull()
      .references(() => guests.id),
    occurredAt: text("occurred_at").notNull(),
    recordedAt: text("recorded_at").notNull(),
    entryType: text("entry_type").notNull().$type<TimelineEntryType>(),
    body: text("body").notNull(),
    createdBy: text("created_by"),
    relatedReservationId: text("related_reservation_id").references(
      () => reservations.id,
    ),
  },
  (t) => [index("timeline_guest_id_idx").on(t.guestId)],
);
