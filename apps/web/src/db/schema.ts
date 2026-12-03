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
    createdOrigin: text("created_origin").notNull().default("staff"),
    unlinkReview: integer("unlink_review").notNull().default(0),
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
    sourceMomentId: text("source_moment_id").notNull(),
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
    unlinkReview: integer("unlink_review").notNull().default(0),
    visibility: text("visibility").notNull().default("normal"),
  },
  (t) => [index("timeline_guest_id_idx").on(t.guestId)],
);

export const allergySeverities = ["life", "symptoms", "unknown"] as const;
export type AllergySeverity = (typeof allergySeverities)[number];

export const allergySources = [
  "profile",
  "capture",
  "migration",
  "resolution",
] as const;
export type AllergySource = (typeof allergySources)[number];

export const guestAllergies = sqliteTable(
  "guest_allergies",
  {
    id: text("id").primaryKey(),
    guestId: text("guest_id")
      .notNull()
      .references(() => guests.id),
    allergenCode: text("allergen_code"),
    otherText: text("other_text"),
    severity: text("severity").notNull().$type<AllergySeverity>(),
    subjectWho: text("subject_who"),
    recordedBy: text("recorded_by").notNull(),
    recordedAt: text("recorded_at").notNull(),
    source: text("source").notNull().$type<AllergySource>(),
    sourceMomentId: text("source_moment_id"),
    linkedReservationId: text("linked_reservation_id"),
    unlinkReview: integer("unlink_review").notNull().default(0),
    deletedAt: text("deleted_at"),
  },
  (t) => [index("guest_allergies_guest_idx").on(t.guestId)],
);

export const guestDietaryAudit = sqliteTable(
  "guest_dietary_audit",
  {
    id: text("id").primaryKey(),
    guestId: text("guest_id").notNull(),
    restrictionId: text("restriction_id"),
    action: text("action").notNull(),
    actor: text("actor").notNull(),
    at: text("at").notNull(),
    detailJson: text("detail_json"),
  },
  (t) => [index("guest_dietary_audit_guest_idx").on(t.guestId)],
);

export const guestAllergyNone = sqliteTable("guest_allergy_none", {
  guestId: text("guest_id")
    .primaryKey()
    .references(() => guests.id),
  recordedBy: text("recorded_by").notNull(),
  recordedAt: text("recorded_at").notNull(),
  deletedAt: text("deleted_at"),
});

export const guestAllergyAudit = sqliteTable(
  "guest_allergy_audit",
  {
    id: text("id").primaryKey(),
    guestId: text("guest_id")
      .notNull()
      .references(() => guests.id),
    allergyId: text("allergy_id"),
    action: text("action").notNull(),
    actor: text("actor").notNull(),
    at: text("at").notNull(),
    detailJson: text("detail_json"),
  },
  (t) => [index("guest_allergy_audit_guest_idx").on(t.guestId)],
);

export const allergyMigrationStatuses = ["pending", "migrated", "dismissed"] as const;
export type AllergyMigrationStatus = (typeof allergyMigrationStatuses)[number];

export const guestAllergyMomentMigration = sqliteTable(
  "guest_allergy_moment_migration",
  {
    momentId: text("moment_id")
      .primaryKey()
      .references(() => guestMoments.id),
    status: text("status").notNull().$type<AllergyMigrationStatus>(),
    migratedAllergyId: text("migrated_allergy_id"),
    decidedBy: text("decided_by"),
    decidedAt: text("decided_at"),
  },
);

export const guestAllergyTimelineMigration = sqliteTable(
  "guest_allergy_timeline_migration",
  {
    timelineEntryId: text("timeline_entry_id").primaryKey(),
    status: text("status").notNull().$type<AllergyMigrationStatus>(),
    migratedAllergyId: text("migrated_allergy_id"),
    decidedBy: text("decided_by"),
    decidedAt: text("decided_at"),
  },
);

export const dietarySources = ["profile", "capture"] as const;
export type DietarySource = (typeof dietarySources)[number];

export const guestDietaryRestrictions = sqliteTable(
  "guest_dietary_restrictions",
  {
    id: text("id").primaryKey(),
    guestId: text("guest_id")
      .notNull()
      .references(() => guests.id),
    restrictionCode: text("restriction_code").notNull(),
    subjectWho: text("subject_who"),
    recordedBy: text("recorded_by").notNull(),
    recordedAt: text("recorded_at").notNull(),
    source: text("source").notNull().$type<DietarySource>(),
    deletedAt: text("deleted_at"),
  },
  (t) => [index("guest_dietary_guest_idx").on(t.guestId)],
);
