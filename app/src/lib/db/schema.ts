import { and, eq, gte, lt, relations, sql } from "drizzle-orm";
import {
  type AnyPgColumn,
  bigint,
  bigserial,
  boolean,
  doublePrecision,
  halfvec,
  index,
  inet,
  integer,
  jsonb,
  pgEnum,
  pgMaterializedView,
  pgTable,
  primaryKey,
  real,
  serial,
  text,
  timestamp,
  varchar,
  vector,
} from "drizzle-orm/pg-core";
import type { DiscriminatedWebhookPayload } from "lemonsqueezy-webhooks";
import type { NarrativeInstruction } from "./narrativeInstruction";
import { tsvector } from "./tsVector";

export const subscriptionTierEnum = pgEnum("subscription_tier", [
  "legacy",
  "basic",
  "plus",
  "ultra",
  "unlimited",
  "mixtral",
]);
export const genderEnum = pgEnum("gender", ["male", "female", "non-binary"]);
export const voiceGenderEnum = pgEnum("voice_gender", ["male", "female"]);
export const voiceLanguageEnum = pgEnum("voice_language", [
  "en", // English
  "de", // German
  "es", // Spanish
  "fr", // French
  "ja", // Japanese
  "pt", // Portuguese
  "zh", // Chinese
  "hi", // Hindi
  "it", // Italian
  "ko", // Korean
  "nl", // Dutch
  "pl", // Polish
  "ru", // Russian
  "sv", // Swedish
  "tr", // Turkish
]);
export const voiceEnum = pgEnum("narration_voice", [
  "Noah",
  "Mila",
  "Oliver",
  "Sandra",
  "Henry",
  "Sophia",
]);
export const storyNoteTypeEnum = pgEnum("story_note_type", [
  "character",
  "relationship",
  "universe",
  "location",
  "item",
]);

export const storyNoteChangeReasonEnum = pgEnum("story_note_change_reason", [
  "user_deleted",
  "user_updated",
  "ai_replaced",
  "ai_deleted",
]);
export const imageQualityEnum = pgEnum("image_quality", ["standard", "high"]);
export const fontSizeEnum = pgEnum("font_size", [
  "smallest",
  "small",
  "medium",
  "large",
  "largest",
]);
export const voteEnum = pgEnum("vote", ["upvote", "downvote"]);
export const conversationModeEnum = pgEnum("conversation_mode", ["chat", "story"]);
export const fontEnum = pgEnum("font", [
  "mate",
  "helvetica",
  "jost",
  "karla",
  "bionic",
  "opendyslexic",
]);
export const storyStyleEnum = pgEnum("story_style", [
  "plain",
  "custom",
  "eloquent",
  "terse",
  "slang",
  "archaic",
  "humanCasual",
]);
export const povEnum = pgEnum("story_pov", ["second", "third", "first"]);
export const storyProgressionRateEnum = pgEnum("story_progression_rate", ["low", "medium", "high"]);
export const languageEnum = pgEnum("language", [
  "en-US",
  "pt-BR",
  "es-LA",
  "zh-CN",
  "ko-KR",
  "fil-PH",
  "fr-FR",
]);
export const visibilityEnum = pgEnum("visibility", ["public", "private"]);
export const scenarioTypeEnum = pgEnum("scenario_type", [
  "counsel",
  "intimacy",
  "confrontation",
  "adventure",
  "custom",
]);
export const creativityLevelEnum = pgEnum("creativity_level", [
  "low",
  "medium",
  "high",
  "extreme",
  "mixtral",
  "control",
]);
export const themeEnum = pgEnum("ui_theme", [
  "gray",
  "gold",
  "bronze",
  "brown",
  "yellow",
  "amber",
  "orange",
  "tomato",
  "red",
  "ruby",
  "crimson",
  "pink",
  "plum",
  "purple",
  "violet",
  "iris",
  "indigo",
  "blue",
  "cyan",
  "teal",
  "jade",
  "green",
  "grass",
  "lime",
  "mint",
  "sky",
]);
export const sexEnum = pgEnum("sex", ["male", "female", "intersex"]);
export const quillTransactionTypeEnum = pgEnum("quill_transaction_type", ["grant", "spend"]);
export const quillTransactionReasonEnum = pgEnum("quill_transaction_reason", [
  "subscription",
  "purchase",
  "referral",
  "promotional",
  "refund",
  "message_generation",
  "scenario_creation",
  "character_creation",
  "image_generation",
  "audio_generation",
  "other",
]);
export const modelEnum = pgEnum("model", ["premium", "ultra"]);

export enum CharacterCategories {
  VideoGameCharacters = "VIDEO_GAME_CHARACTERS",
  MusicAndBands = "MUSIC_AND_BANDS",
  MoviesAndTheater = "MOVIES_AND_THEATER",
  TvShows = "TV_SHOWS",
  CartoonsAndComics = "CARTOONS_AND_COMICS",
  BooksAndLiterature = "BOOKS_AND_LITERATURE",
  AnimeAndManga = "ANIME_AND_MANGA",
  CelebritiesAndRealPeople = "CELEBRITIES_AND_REAL_PEOPLE",
  OtherMedia = "OTHER_MEDIA",
}

export const conversations = pgTable(
  "conversations",
  {
    id: serial("id").primaryKey(),

    creatorId: integer("creator_id")
      .notNull()
      .references(() => users.id),
    selectedPersonaId: integer("selected_persona_id").references(() => userPersonas.id),
    name: text("name"),
    settingEnableThoughts: boolean("setting_enable_thoughts"),
    settingControlMode: boolean("setting_control_mode"),
    settingPrefixMode: boolean("setting_prefix_mode"),
    settingSupercharged: boolean("setting_supercharged"),
    settingModel: modelEnum("setting_model").default("premium"),
    settingConversationMode: conversationModeEnum("setting_conversation_mode"),
    settingEnableThinking: boolean("setting_enable_thinking"),
    settingImageFrequency: integer("setting_image_frequency").default(9),
    settingImageQuality: imageQualityEnum("setting_image_quality").default("standard"),
    scenarioId: integer("scenario_id")
      .notNull()
      .references(() => scenarios.id),
    relationshipSummary: text("relationship_summary"), //TODO: Likely remove, redundant with scenario
    visibility: visibilityEnum("visibility").default("public"),
    isDeleted: boolean("is_deleted").default(false).notNull(),
    settingShowFormatting: boolean("setting_show_formatting").default(true).notNull(),
    settingGenerateImages: boolean("setting_generate_images").default(true).notNull(),
    settingNarrationVoice: voiceEnum("setting_narration_voice"),
    customNarratorVoiceId: integer("custom_narrator_voice_id").references(() => customVoices.id),
    settingWritingPov: povEnum("setting_writing_pov"),
    settingStoryNotes: text("setting_story_notes"),
    settingStoryStyle: storyStyleEnum("setting_story_style").default("plain"),
    settingStoryProgressionRate: storyProgressionRateEnum("setting_story_progression_rate").default(
      "medium",
    ),
    settingStorySecrets: text("setting_story_secrets"),
    settingCustomStoryStyle: text("setting_custom_story_style"),
    settingEnableRolls: boolean("setting_enable_rolls"),
    settingEnabledAdvancedMemory: boolean("setting_enabled_advanced_memory").default(true),
    createdAt: timestamp("created_at").notNull().defaultNow(),
    updatedAt: timestamp("updated_at"),
    backgroundImage: text("background_image"),
    downgraded: boolean("downgraded").default(false).notNull(),
    downgradedAt: timestamp("downgraded_at"),
  },
  (table) => [index("conversation_creator_idx").on(table.creatorId)],
);

export const users = pgTable(
  "users",
  {
    id: serial("id").primaryKey().notNull(),
    username: text("username").unique().notNull(),
    disposableEmailDetected: boolean("disposable_email_detected").default(false),
    anonymousUid: text("anonymous_uid"),
    specialTrial: boolean("special_trial").default(false),
    specialTrialQuills: integer("special_trial_quill_count").default(0),
    premiumUntil: timestamp("premium_until", { mode: "date" }),
    blockSubscriptionUntil: timestamp("block_subscription_until"),
    supabaseUid: varchar("supabase_uid", { length: 200 }).unique(),
    preferredName: text("preferred_name").notNull().default("Silk"),
    preferredFontSize: fontSizeEnum("preferred_font_size").notNull().default("medium"),
    personaDescription: text("persona_description"),
    defaultSex: sexEnum("preferred_sex"),
    mostRecentFingerprint: text("most_recent_fingerprint"),
    mostRecentIpAddress: text("most_recent_ip_address"),
    mostRecentIpAddressInet: inet("most_recent_ip_address_inet"),
    defaultGender: genderEnum("preferred_gender"),
    email: text("email").unique(),
    emailNormalized: text("email_normalized").unique(),
    subscriberEmail: text("subscriber_email").unique(),
    phone: text("phone").unique(),
    preferredFont: fontEnum("preferred_font").default("mate").notNull(),
    preferredTheme: themeEnum("preferred_theme"),
    preferredPov: povEnum("preferred_pov").default("second").notNull(),
    preferredCreativity: creativityLevelEnum("preferred_creativity").default("high").notNull(),
    preferredLanguage: languageEnum("preferred_language").default("en-US").notNull(),
    quills: integer("quill_count").default(0).notNull(),
    dailyQuills: integer("daily_quill_count").default(0).notNull(),
    ultrachargeCount: integer("ultracharge_count").default(0).notNull(),
    monthlyQuills: integer("monthly_quill_count").default(0).notNull(),
    paidQuills: integer("paid_quill_count").default(0).notNull(),
    freeQuills: integer("free_quill_count").default(0).notNull(),
    referralQuills: integer("referral_quill_count").default(0).notNull(),
    totalQuills: integer("total_quill_count").default(0).notNull(),
    allowAdult: boolean("allow_adult").default(false).notNull(),
    useTurbo: boolean("use_turbo").default(false).notNull(),
    role: text("role").$type<"admin" | "user">().default("user"),
    createdAt: timestamp("created_at").notNull().defaultNow(),
    updatedAt: timestamp("updated_at"),
    lastLoginAt: timestamp("last_login_at"),
    highUsage: boolean("high_usage").default(false).notNull(),
    proxyUsageDetected: boolean("proxy_usage_detected"),
    duplicateAccountDetected: boolean("duplicate_account_detected").default(false).notNull(),
    processingLevel: boolean("processing_level").default(false).notNull(),
    defaultPersonaId: integer("default_persona_id").references((): AnyPgColumn => userPersonas.id),
  },
  (table) => [index("supabase_uid_index").on(table.supabaseUid)],
);

export const usersRelations = relations(users, () => ({}));
export const scenarios = pgTable(
  "scenarios",
  {
    id: bigserial("id", { mode: "number" }).primaryKey(),
    creatorId: integer("creator_id").references(() => users.id),
    title: text("title").notNull(),
    description: text("description").notNull(),
    background: text("background").notNull(),
    tagline: text("tagline").notNull(),
    callToAction: text("call_to_action").notNull(),
    introText: text("intro_text").notNull(),
    startingScene: text("starting_scene").notNull(),
    characterDescriptions: text("character_descriptions").notNull(),
    previewImage: text("preview_image").notNull(),
    public: boolean("is_public").notNull(),
    canHighlight: boolean("can_highlight").notNull(),
    messageCount: integer("message_count").notNull(),
    canSearch: boolean("can_search").notNull(),
    isAdult: boolean("is_adult").notNull(),
    context: text("context").notNull(),
    tags: text("tags").array(),
    goalPoints: text("goal_points").array(),
    scenarioType: scenarioTypeEnum("scenario_type").notNull(),
    passesModeration: boolean("passes_moderation"),
    continuationOptions: text("continuation_options").array(),
    createdAt: timestamp("created_at").notNull().defaultNow(),
    updatedAt: timestamp("updated_at"),
    shortDescription: text("short_description"),
    ageEstimate: integer("age_estimate"),
    hasGraphicViolence: boolean("has_graphic_violence"),
    isUnderage: boolean("is_underage"),
    hasInnuendo: boolean("has_innuendo"),
    isUnsettling: boolean("is_unsettling"),
    isHatePromotion: boolean("is_hate_promotion"),
    isSexual: boolean("is_sexual"),
    isSuitable: boolean("is_suitable"),
    isUnsafe: boolean("is_unsafe"),
    isCelebrity: boolean("is_celebrity"),
    reasonShownToUser: text("reason_shown_to_user"),
    ignoreSignInRestrictions: boolean("ignore_sign_in_restrictions").default(false),
    searchField: tsvector("search_field", {
      sources: [
        ["scenarios.title", "A"],
        ["scenarios.title", "A"],
        ["scenarios.character_descriptions", "A"],
        ["scenarios.intro_text", "B"],
        ["scenarios.intro_text", "B"],
        ["scenarios.tags", "B"],
        ["scenarios.call_to_action", "B"],
        ["scenarios.tagline", "B"],
        ["scenarios.goal_points", "D"],
        ["scenarios.background", "D"],
      ],
    }),
  },
  (table) => [index("scenarios_creator_idx").on(table.creatorId)],
);
export const userScenarioFavorites = pgTable("user_scenario_favorites", {
  id: bigserial("id", { mode: "number" }).primaryKey(),
  scenarioId: integer("scenario_id").references(() => scenarios.id),
  userId: integer("user_id").references(() => users.id),
});
export const userCharacterFavorites = pgTable(
  "user_character_favorites",
  {
    id: bigserial("id", { mode: "number" }),
    characterId: integer("character_id").references(() => characters.id),
    userId: integer("user_id").references(() => users.id),
    isFavorite: boolean("is_favorite").notNull(),
  },
  (table) => [primaryKey({ columns: [table.userId, table.characterId] })],
);
export const userSubscriptions = pgTable("user_subscriptions", {
  id: bigserial("id", { mode: "number" }),
  userId: integer("user_id")
    .references(() => users.id)
    .unique(),
  subscriptionId: text("subscription_id"),
  testMode: boolean("test_mode"),
  validUntil: timestamp("valid_until"),
  tier: subscriptionTierEnum("tier"),
});
export const userCharacterFavoritesRelations = relations(userCharacterFavorites, ({ one }) => ({
  character: one(characters, {
    fields: [userCharacterFavorites.characterId],
    references: [characters.id],
  }),
  user: one(users, {
    fields: [userCharacterFavorites.userId],
    references: [users.id],
  }),
}));
export const scenarioSlots = pgTable(
  "scenario_slots",
  {
    id: bigserial("id", { mode: "number" }).primaryKey(),
    scenarioId: integer("scenario_id").references(() => scenarios.id),
    defaultCharacterId: integer("default_character_id").references(() => characters.id),
    name: text("name"),
    description: text("description"),
    background: text("background"),
    defaultCustomVoiceId: integer("default_custom_voice_id").references(() => customVoices.id),
    createdAt: timestamp("created_at").notNull().defaultNow(),
    updatedAt: timestamp("updated_at"),
  },
  (table) => [index("scenario_idx").on(table.scenarioId)],
);
export const scenarioSlotsRelations = relations(scenarioSlots, ({ one, many }) => ({
  scenario: one(scenarios, {
    fields: [scenarioSlots.scenarioId],
    references: [scenarios.id],
  }),
  defaultCharacter: one(characters, {
    fields: [scenarioSlots.defaultCharacterId],
    references: [characters.id],
  }),
  defaultCustomVoice: one(customVoices, {
    fields: [scenarioSlots.defaultCustomVoiceId],
    references: [customVoices.id],
  }),
  conversationCharacterSlots: many(conversationCharacterSlots), // New relation added
}));

export const scenariosRelations = relations(scenarios, ({ many }) => ({
  slots: many(scenarioSlots),
  conversations: many(conversations),
  scenariosToCollections: many(scenarioCollectionsToScenarios),
}));
export const lemonWebhooks = pgTable("lemon_webhooks", {
  id: bigserial("id", { mode: "number" }).primaryKey(),
  lemonWebhookId: text("lemon_webhook_id").notNull(),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  success: boolean("success").notNull().default(false),
  error: text("error"),
  payload: jsonb("payload").$type<DiscriminatedWebhookPayload<unknown>>(),
  response: jsonb("response").$type<unknown>(),
});

export const quillTransactions = pgTable(
  "quill_transactions",
  {
    id: bigserial("id", { mode: "number" }).primaryKey(),
    userId: integer("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),

    // Transaction details
    amount: integer("amount").notNull(),
    type: quillTransactionTypeEnum("type").notNull(),
    reason: quillTransactionReasonEnum("reason").notNull(),

    // Balance snapshots before the transaction
    paidQuillsBefore: integer("paid_quills_before").notNull(),
    monthlyQuillsBefore: integer("monthly_quills_before").notNull(),
    freeQuillsBefore: integer("free_quills_before").notNull(),
    referralQuillsBefore: integer("referral_quills_before").notNull(),
    dailyQuillsBefore: integer("daily_quills_before").notNull(),
    totalQuillsBefore: integer("total_quills_before").notNull(),

    // Balance snapshots after the transaction
    paidQuillsAfter: integer("paid_quills_after").notNull(),
    monthlyQuillsAfter: integer("monthly_quills_after").notNull(),
    freeQuillsAfter: integer("free_quills_after").notNull(),
    referralQuillsAfter: integer("referral_quills_after").notNull(),
    dailyQuillsAfter: integer("daily_quills_after").notNull(),
    totalQuillsAfter: integer("total_quills_after").notNull(),

    // Optional context references
    lemonWebhookId: bigserial("lemon_webhook_id", {
      mode: "number",
    }).references(() => lemonWebhooks.id),
    messageId: bigserial("message_id", { mode: "number" }).references(() => messages.id),
    scenarioId: bigserial("scenario_id", { mode: "number" }).references(() => scenarios.id),
    characterId: bigserial("character_id", { mode: "number" }).references(() => characters.id),

    // Additional metadata
    description: text("description"),
    metadata: jsonb("metadata").$type<unknown>(),

    createdAt: timestamp("created_at").notNull().defaultNow(),
  },
  (table) => [
    index("quill_transactions_user_idx").on(table.userId),
    index("quill_transactions_type_idx").on(table.type),
    index("quill_transactions_reason_idx").on(table.reason),
    index("quill_transactions_created_at_idx").on(table.createdAt),
    index("quill_transactions_message_idx").on(table.messageId),
    index("quill_transactions_scenario_idx").on(table.scenarioId),
    index("quill_transactions_character_idx").on(table.characterId),
  ],
);

export const characters = pgTable(
  "character",
  {
    id: bigserial("id", { mode: "number" }).primaryKey(),
    creatorId: integer("creator_id").references(() => users.id),
    age: integer("age"),
    preferredName: text("preferred_name").notNull(),
    avatarImage: text("avatar_image").notNull(),
    avatarThumbnailImage: text("avatar_thumbnail_image").notNull(),
    firstName: text("first_name"),
    lastName: text("last_name"),
    embedding: halfvec("character_embedding_short", { dimensions: 256 }),
    fullEmbedding: halfvec("character_full_embedding_short", {
      dimensions: 256,
    }),
    description: text("description").notNull(),
    occupation: text("occupation"),
    taglines: text("taglines").array(),
    nickNames: text("nick_names").array(),
    backstory: text("backstory").array(),
    memories: text("memories").array(),
    universeDescription: text("universe_description"),
    universeTags: text("universe_tags").array(),
    gender: genderEnum("gender"),
    searchTerms: text("search_terms"),
    summary: text("summary"),
    characterMotivation: text("characterMotivation"),
    sex: sexEnum("sex"),
    isAdultAllowed: boolean("is_adult_allowed"),
    visibility: visibilityEnum("visibility").default("public"),
    isAdultCharacter: boolean("is_adult_character").notNull().default(false),
    speakingStyle: text("speaking_style"),
    speakingExamples: text("speaking_examples").array(),
    personalityTraits: text("personality_traits").array(),
    personalityDescription: text("personality_description"),
    intimacyStyle: text("intimacy_style"),
    visualDescription: text("visual_description"),
    adultVisualDescription: text("adult_visual_description"),
    isCelebrity: boolean("is_celebrity"),
    passesModeration: boolean("passes_moderation"),
    isAnimal: boolean("is_animal"),
    isPersona: boolean("is_persona"),
    isPornographic: boolean("is_pornographic"),
    isGrosslyUnderage: boolean("is_grossly_underage"),
    isDisgusting: boolean("is_disgusting"),
    externalSourceId: text("external_source_id"),
    externalSourceUrl: text("external_source_url"),

    //TODO: Set default values for scenarios
    scenarioSeedIntimacy: text("scenario_seed_intimacy"),
    scenarioSeedCounsel: text("scenario_seed_counsel"),
    scenarioSeedConfrontation: text("scenario_seed_confrontation"),
    scenarioSeedAdventure: text("scenario_seed_adventure"),
    categories: text("categories").array(),
    tags: text("tags").array(),
    totalWordCount: integer("total_word_count").default(0),
    imageContentDescription: text("image_content_description"),
    altText: text("avatar_alt_text"),
    ageEstimate: integer("age_estimate"),
    hasGraphicViolence: boolean("has_graphic_violence"),
    isUnderage: boolean("is_underage"),
    isUnsettling: boolean("is_unsettling"),
    isHatePromotion: boolean("is_hate_promotion"),
    isCustom: boolean("is_custom").default(false),
    blockSearch: boolean("block_search").default(false),
    isSexual: boolean("is_sexual"),
    isSuitable: boolean("is_suitable"),
    isUnsafe: boolean("is_unsafe"),
    reasonShownToUser: text("reason_shown_to_user"),
    generatedTags: text("generated_tags").array(),
    internalSourceCharacterId: bigserial("internal_source_character_id", {
      mode: "number",
    }).references((): AnyPgColumn => characters.id),
    categoryId: text("category_id")
      .notNull()
      // .$type<CharacterCategory>()  TODO: Update values
      .default("CUSTOM")
      .references(() => characterCategories.id),
    createdAt: timestamp("created_at").notNull().defaultNow(),
    updatedAt: timestamp("updated_at"),
    searchField: tsvector("search_field", {
      sources: [
        ["character.preferred_name", "A"],
        ["character.preferred_name", "A"],
        ["character.preferred_name", "A"],
        ["character.first_name", "B"],
        ["character.last_name", "B"],
        ["character.tags", "C"],
        ["character.visual_description", "D"],
        ["character.universe_description", "D"],
        ["character.occupation", "D"],
      ],
    }),
  },
  (table) => [
    index("character_creator_idx").on(table.creatorId),
    index("character_embedding_idx").using("hnsw", table.embedding.op("halfvec_cosine_ops")),
    index("character_full_embedding_idx").using(
      "hnsw",
      table.fullEmbedding.op("halfvec_cosine_ops"),
    ),
  ],
);

export const messageDeleteReasonEnum = pgEnum("conversation_message_deletion_reason", [
  "regenerated",
  "filtered",
  "user",
]);
export const characterCategories = pgTable("character_categories", {
  id: text("id").primaryKey(),
  tags: text("tags").array(),
  friendlyTitle: text("friendly_title"),
  title: text("title"),
  description: text("description"),
  previewImage: text("preview_image"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

const _characterCategoriesRelations = relations(characterCategories, ({ many }) => ({
  characters: many(characters),
}));

export const messages = pgTable(
  "messages",
  {
    embedding: vector("message_embedding", { dimensions: 768 }),
    embeddingV2: vector("message_embedding_v2", { dimensions: 3072 }),
    id: bigserial("id", { mode: "number" }).primaryKey(),
    conversationId: integer("conversation_id")
      .notNull()
      .references(() => conversations.id),
    content: text("content").array(),
    modelId: text("model_id"),
    creatorId: integer("creator_id")
      .notNull()
      .references(() => users.id),
    userRating: integer("user_rating"),
    userRatingNote: text("user_rating_note"),
    critiqueCategory: text("critique_category"),
    critiqueSentiment: text("critique_sentiment"),
    critiqueExpandedInstruction: text("critique_expanded"),
    personaId: integer("persona_id").references(() => userPersonas.id),
    deleteReason: messageDeleteReasonEnum("delete_reason"),
    instructions: jsonb("jsonb").$type<NarrativeInstruction[]>(),
    rawResponse: jsonb("raw_response").$type<unknown>(),
    critique: text("critique"),
    isRemix: boolean("is_remix").default(false),
    inputTokens: integer("input_tokens"),
    outputTokens: integer("output_tokens"),
    userVote: voteEnum("user_vote"),
    thinkingTrace: text("thinking_trace"),
    thinkingTraceRaw: text("thinking_trace_raw"),
    userBranched: boolean("user_branched").default(false),
    nextSiblingId: integer("next_sibling_id").references((): AnyPgColumn => messages.id),
    previousSiblingId: integer("previous_sibling_id").references((): AnyPgColumn => messages.id),
    activeChildId: integer("active_child_id").references((): AnyPgColumn => messages.id),
    parentId: integer("parent_id").references((): AnyPgColumn => messages.id),
    deleteJustification: text("delete_justification"),
    sceneDescription: text("scene_description"),
    locationDescription: text("location_description"),
    continuationOptions: text("continuation_options").array(),
    createdAt: timestamp("created_at").notNull().defaultNow(),
    updatedAt: timestamp("updated_at").defaultNow(),
    aiGenerated: boolean("ai_generated").notNull(),
    visibleInstructions: text("visible_instructions"), // Shown to the user isntead of instructions when present
    supercharged: boolean("supercharged").default(false),
    attachedImage: text("attached_image"),
    attachedImageAlt: text("attached_image_alt"),
    compactionId: integer("compaction_id").references(() => compactions.id),
    wordCount: integer("word_count"),
    moderationToxic: real("moderation_toxic"),
    moderationInsult: real("moderation_insult"),
    moderationProfanity: real("moderation_profanity"),
    moderationDerogatory: real("moderation_derogatory"),
    moderationSexual: real("moderation_sexual"),
    moderationDeathHarmTragedy: real("moderation_death_harm_tragedy"),
    moderationViolent: real("moderation_violent"),
    moderationFirearmsWeapons: real("moderation_firearms_weapons"),
    moderationPublicSafety: real("moderation_public_safety"),
    moderationHealth: real("moderation_health"),
    moderationReligionBelief: real("moderation_religion_belief"),
    moderationIllicitDrugs: real("moderation_illicit_drugs"),
    moderationWarConflict: real("moderation_war_conflict"),
    moderationPolitics: real("moderation_politics"),
    moderationFinance: real("moderation_finance"),
    moderationLegal: real("moderation_legal"),
    moderationCsam: real("moderation_csam"),
    moderationSelfHarm: real("moderation_self_harm"),
    moderationSelfHarmInstructions: real("moderation_self_harm_instructions"),
    moderationSelfHarmIntent: real("moderation_self_harm_intent"),
    summaryLevel1: text("summary_level_1"),
    summaryLevel2: text("summary_level_2"),
    summaryLevel3: text("summary_level_3"),
    summaryImportance: real("summary_importance"),
    summaryCharacters:
      jsonb("summary_characters").$type<
        {
          name: string;
          description: string;
          fullName: string;
          importance: number;
        }[]
      >(),
    branchName: text("branch_name"),
    commitHash: text("commit_hash"),
    llmRequestId: integer("llm_request_id").references((): AnyPgColumn => llmRequests.id),
  },
  (table) => [
    index("compaction_idx").on(table.compactionId),
    index("conversation_idx").on(table.conversationId),
    index("embeddingIndex").using("hnsw", table.embeddingV2.op("vector_cosine_ops")),
    index("next_sibling_idx").on(table.nextSiblingId),
    index("previous_sibling_idx").on(table.previousSiblingId),
    index("active_child_idx").on(table.activeChildId),
    index("parent_idx").on(table.parentId),
  ],
);

export const messagesRelations = relations(messages, ({ one }) => ({
  conversation: one(conversations, {
    fields: [messages.conversationId],
    references: [conversations.id],
  }),
  compaction: one(compactions, {
    fields: [messages.compactionId],
    references: [compactions.id],
  }),
  nextSibling: one(messages, {
    fields: [messages.nextSiblingId],
    references: [messages.id],
  }),
  previousSibling: one(messages, {
    fields: [messages.previousSiblingId],
    references: [messages.id],
  }),
}));

export const scenarioCollections = pgTable("scenario_collections", {
  id: serial("id").primaryKey(),
  title: text("title"),
  slug: text("slug"),
  description: text("description"),
  creatorId: integer("creator_id")
    .notNull()
    .references(() => users.id),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow(),
});
export const userPersonas = pgTable("user_personas", {
  id: serial("id").primaryKey(),
  age: integer("age"),
  gender: genderEnum("gender"),
  sex: sexEnum("sex"),
  preferredName: text("preferred_name"),
  summary: text("summary"),
  details: text("details"),
  avatarImageSrc: text("avatar_image_src"),
  customVoiceId: integer("custom_voice_id").references(() => customVoices.id),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow(),
  ownerId: integer("owner_id")
    .notNull()
    .references(() => users.id),
});

export const userPersonasRelations = relations(userPersonas, ({ one }) => ({
  owner: one(users, {
    fields: [userPersonas.ownerId],
    references: [users.id],
  }),
}));

export const scenarioCollectionsRelations = relations(scenarioCollections, ({ many }) => ({
  scenariosToCollections: many(scenarioCollectionsToScenarios),
}));

export const scenarioCollectionsToScenarios = pgTable(
  "scenariocollections_to_scenarios",
  {
    collectionId: integer("collection_id")
      .notNull()
      .references(() => scenarioCollections.id),
    scenarioId: integer("scenario_id")
      .notNull()
      .references(() => scenarios.id),
  },
  (t) => [primaryKey({ columns: [t.collectionId, t.scenarioId] })],
);
export const scenarioCollectionsToScenariosRelations = relations(
  scenarioCollectionsToScenarios,
  ({ one }) => ({
    collection: one(scenarioCollections, {
      fields: [scenarioCollectionsToScenarios.collectionId],
      references: [scenarioCollections.id],
    }),
    scenario: one(scenarios, {
      fields: [scenarioCollectionsToScenarios.scenarioId],
      references: [scenarios.id],
    }),
  }),
);

export const sharedConversations = pgTable("shared_conversations", {
  id: text("id").notNull().unique(),
  conversationId: integer("conversation_id")
    .notNull()
    .references(() => conversations.id),
  messages: integer("message_ids").array().notNull(),
  previewImage: text("preview_image"),
  title: text("title"),
  viewCount: integer("view_count").notNull().default(0),
  viewIps: text("view_ips").notNull().array(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow(),
});
export const sharedConversationsRelations = relations(sharedConversations, ({ one }) => ({
  conversation: one(conversations, {
    fields: [sharedConversations.conversationId],
    references: [conversations.id],
  }),
}));
export const charactersToScenarioSlots = pgTable(
  "characters_to_scenario_slots",
  {
    characterId: integer("character_id")
      .notNull()
      .references(() => characters.id),
    scenarioSlotId: integer("slot_id")
      .notNull()
      .references(() => scenarioSlots.id),
  },
  (t) => [primaryKey({ columns: [t.characterId, t.scenarioSlotId] })],
);
export const charactersToScenarioSlotsRelations = relations(
  charactersToScenarioSlots,
  ({ one }) => ({
    character: one(characters, {
      fields: [charactersToScenarioSlots.characterId],
      references: [characters.id],
    }),
    scenarioSlot: one(scenarioSlots, {
      fields: [charactersToScenarioSlots.scenarioSlotId],
      references: [scenarioSlots.id],
    }),
  }),
);
export const charactersRelations = relations(characters, ({ many, one }) => ({
  charactersToScenarioSlots: many(charactersToScenarioSlots),
  charactersToCharacterFavorites: many(userCharacterFavorites),
  conversationCharacterSlots: many(conversationCharacterSlots),
  creator: one(users, {
    fields: [characters.creatorId],
    references: [users.id],
  }),
  category: one(characterCategories, {
    fields: [characters.categoryId],
    references: [characterCategories.id],
  }),
}));

export const conversationCharacterSlots = pgTable(
  "conversation_character_slots",
  {
    id: serial("id").primaryKey(),
    conversationId: integer("conversation_id")
      .notNull()
      .references(() => conversations.id, { onDelete: "cascade" }),
    characterId: integer("character_id")
      .notNull()
      .references(() => characters.id),
    scenarioSlotId: integer("scenario_slot_id").references(() => scenarioSlots.id),
    isPresent: boolean("is_present").notNull().default(true),
    controllerId: integer("controller_id").references(() => users.id),
    customVoiceId: integer("custom_voice_id").references(() => customVoices.id),
    // Character overrides per conversation
    overrideImageUrl: text("override_image_url"),
    overrideName: text("override_name"),
    overrideNickname: text("override_nickname"),
    overrideDescription: text("override_description"),
    overrideVisualDescription: text("override_visual_description"),
  },
  (table) => [
    index("conversation_character_slot_conversation_idx").on(table.conversationId),
    index("conversation_character_slot_scenario_slot_idx").on(table.scenarioSlotId),
    index("conversation_character_slot_character_idx").on(table.characterId),
    index("conversation_character_slot_controller_idx").on(table.controllerId),
  ],
);
export const conversationCharacterSlotsRelations = relations(
  conversationCharacterSlots,
  ({ one }) => ({
    conversation: one(conversations, {
      fields: [conversationCharacterSlots.conversationId],
      references: [conversations.id],
    }),
    scenarioSlot: one(scenarioSlots, {
      fields: [conversationCharacterSlots.scenarioSlotId],
      references: [scenarioSlots.id],
    }),
    controller: one(users, {
      fields: [conversationCharacterSlots.controllerId],
      references: [users.id],
    }),
    character: one(characters, {
      fields: [conversationCharacterSlots.characterId],
      references: [characters.id],
    }),
  }),
);
export const conversationsRelations = relations(conversations, ({ many, one }) => ({
  messages: many(messages),
  compactions: many(compactions),
  creator: one(users, {
    fields: [conversations.creatorId],
    references: [users.id],
  }),
  selectedPersona: one(userPersonas, {
    fields: [conversations.selectedPersonaId],
    references: [userPersonas.id],
  }),
  characterSlots: many(conversationCharacterSlots),
  scenario: one(scenarios, {
    fields: [conversations.scenarioId],
    references: [scenarios.id],
  }),
}));
export const compactions = pgTable(
  "message_compactions",
  {
    id: bigserial("id", { mode: "bigint" }).primaryKey(),
    conversationId: integer("conversation_id")
      .notNull()
      .references(() => conversations.id),
    summary: text("summary"),
    aiContext: text("ai_context"),
    elapsedTime: text("elapsed_time"),
    createdAt: timestamp("created_at").defaultNow().notNull(),
    updatedAt: timestamp("updated_at").defaultNow(),
  },
  (table) => [index("conversation_compaction_idx").on(table.conversationId)],
);

export const compactionsRelations = relations(compactions, ({ many, one }) => ({
  messages: many(messages),
  conversation: one(conversations, {
    fields: [compactions.conversationId],
    references: [conversations.id],
  }),
}));

export const llmRequests = pgTable("llm_requests", {
  id: serial("id").primaryKey(),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  modelId: text("model_id").notNull(),
  provider: text("provider").notNull(),
  inputTokens: integer("input_tokens").notNull(),
  outputTokens: integer("output_tokens").notNull(),
  promptStoragePath: text("prompt_storage_path"),
  costEstimate: real("cost_estimate"),
  generationReason: text("generation_reason").notNull(),
  gitBranch: text("git_branch"),
  gitCommitHash: text("git_commit_hash"),
  messageId: integer("message_id").references((): AnyPgColumn => messages.id),
});

export const userCharacters = pgTable("user_character", {
  id: serial("id").primaryKey(),
  preferredName: text("preferred_name"),
  gender: genderEnum("gender"), // Assuming genderEnum is a custom enum type you've defined
  sex: sexEnum("sex"), // Assuming sexEnum is a custom enum type you've defined
  visualDescription: text("visual_description"),
  avatarImageSrc: text("avatar_image_src"),
  creatorId: integer("creator_id")
    .references(() => users.id)
    .default(1),
  characterId: bigserial("character_id", { mode: "number" }).references(() => characters.id),
  personalityDescription: text("personality_description"),
  universeDescription: text("universe_description"),
  briefDescription: text("brief_description"),
  speakingDescription: text("speaking_description"),
  age: integer("age"), // Assuming age is an integer value
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

export const userCharactersRelations = relations(userCharacters, ({ one }) => ({
  sourceCharacter: one(characters, {
    fields: [userCharacters.characterId],
    references: [characters.id],
  }),
}));

export const characterHistoricalStats = pgMaterializedView("character_trending_scores").as((qb) => {
  // First calculate historical daily counts
  const dailyCounts = qb.$with("daily_counts").as(
    qb
      .select({
        characterId: conversationCharacterSlots.characterId,
        dailyCount: sql<number>`COUNT(DISTINCT ${messages.conversationId})`.as("daily_count"),
        createdDate: sql<Date>`DATE(${messages.createdAt})`.as("created_date"),
      })
      .from(messages)
      .where(
        and(
          gte(messages.createdAt, sql`CURRENT_DATE - INTERVAL '30 days'`),
          lt(messages.createdAt, sql`CURRENT_DATE - INTERVAL '4 days'`),
        ),
      )
      .leftJoin(
        conversationCharacterSlots,
        eq(conversationCharacterSlots.conversationId, messages.conversationId),
      )
      .groupBy(conversationCharacterSlots.characterId, sql`DATE(${messages.createdAt})`),
  );

  // Calculate recent message counts
  const recentMessageCount = qb.$with("recent_message_count").as(
    qb
      .select({
        recentCount: sql<number>`COUNT(DISTINCT ${messages.conversationId})`.as("recent_count"),
        characterId: conversationCharacterSlots.characterId,
      })
      .from(messages)
      .innerJoin(
        conversationCharacterSlots,
        eq(conversationCharacterSlots.conversationId, messages.conversationId),
      )
      .where(
        and(
          gte(messages.createdAt, sql`CURRENT_DATE - INTERVAL '4 days'`),
          lt(messages.createdAt, sql`CURRENT_DATE`),
        ),
      )
      .groupBy(conversationCharacterSlots.characterId),
  );

  // Final trending score calculation
  const trendingScore = qb
    .with(dailyCounts, recentMessageCount)
    .select({
      characterId: characters.id,
      trendingScore: sql<number>`
        CASE
          WHEN COALESCE(STDDEV(${dailyCounts.dailyCount}), 0) > 0 THEN
            (COALESCE(${recentMessageCount.recentCount}, 0) - COALESCE(AVG(${dailyCounts.dailyCount}), 0))
            / STDDEV(${dailyCounts.dailyCount})
          WHEN COALESCE(AVG(${dailyCounts.dailyCount}), 0) = 0 AND COALESCE(${recentMessageCount.recentCount}, 0) > 0 THEN
            3
          WHEN COALESCE(AVG(${dailyCounts.dailyCount}), 0) > 0 AND COALESCE(${recentMessageCount.recentCount}, 0) = 0 THEN
            -3
          ELSE
            0
        END
      `.as("trending_score"),
      avgMessageCount: sql<number>`COALESCE(AVG(${dailyCounts.dailyCount}), 0)`.as(
        "avg_message_count",
      ),
      stdDevMessageCount: sql<number>`COALESCE(STDDEV(${dailyCounts.dailyCount}), 0)`.as(
        "stddev_message_count",
      ),
      recentMessageCount: sql<number>`COALESCE(${recentMessageCount.recentCount}, 0)`.as(
        "recent_message_count",
      ),
    })
    .from(characters)
    .leftJoin(dailyCounts, eq(dailyCounts.characterId, characters.id))
    .leftJoin(recentMessageCount, eq(recentMessageCount.characterId, characters.id))
    .groupBy(characters.id, recentMessageCount.recentCount);

  return trendingScore;
});

export const scenarioWordCounts = pgMaterializedView("scenario_word_counts").as((qb) => {
  return qb
    .select({
      scenarioId: conversations.scenarioId,
      totalWordCount: sql<number>`SUM(${messages.wordCount})`.as("scenario_total_word_count"),
    })
    .from(conversations)
    .innerJoin(messages, eq(messages.conversationId, conversations.id))
    .groupBy(conversations.scenarioId);
});

export const characterTagStats = pgMaterializedView("character_tag_stats").as((qb) => {
  // Unnest the tags from each public character
  const unnestTags = qb.$with("unnested_tags").as(
    qb
      .select({
        characterId: characters.id,
        totalWordCount: characters.totalWordCount,
        isAdultCharacter: characters.isAdultCharacter,
        passesModeration: characters.passesModeration,
        tag: sql<string>`unnest(${characters.generatedTags})`.as("tag"),
      })
      .from(characters)
      .where(and(eq(characters.visibility, "public"), eq(characters.passesModeration, true))),
  );

  // Aggregate tag statistics - focused only on public characters
  return qb
    .with(unnestTags)
    .select({
      tag: unnestTags.tag,
      // Count of public characters with this tag
      characterCount: sql<number>`COUNT(DISTINCT ${unnestTags.characterId})`.as("character_count"),
      // Total word count for this tag
      totalWordCount: sql<number>`SUM(${unnestTags.totalWordCount})`.as("total_word_count"),
      // Count of non-adult characters
      nonAdultCount: sql<number>`
        COUNT(DISTINCT CASE 
          WHEN NOT ${unnestTags.isAdultCharacter} 
          THEN ${unnestTags.characterId} 
        END)
      `.as("non_adult_count"),
      // Count of adult characters
      adultCount: sql<number>`
        COUNT(DISTINCT CASE 
          WHEN ${unnestTags.isAdultCharacter} 
          THEN ${unnestTags.characterId} 
        END)
      `.as("adult_count"),
    })
    .from(unnestTags)
    .groupBy(unnestTags.tag);
});

export const lemonOrders = pgTable("lemon_orders", {
  id: bigint("id", { mode: "number" }).primaryKey(),
  amount: doublePrecision("amount"),
  date: timestamp("date"),
  email: text("email"),
  isRenewal: boolean("is_renewal"),
  productId: bigint("product_id", { mode: "number" }),
  purchaseType: text("purchase_type"),
  status: text("status"),
  variantId: bigint("variant_id", { mode: "number" }),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const trendingCharactersView = pgMaterializedView("trending_characters_view").as((qb) => {
  return qb
    .select({
      // Character info
      characterId: characters.id,
      preferredName: characters.preferredName,
      avatarImage: characters.avatarImage,
      avatarThumbnailImage: characters.avatarThumbnailImage,
      description: characters.description,
      gender: characters.gender,
      visibility: characters.visibility,
      passesModeration: characters.passesModeration,
      creatorId: characters.creatorId,
      isAdultCharacter: characters.isAdultCharacter,
      categoryId: characters.categoryId,
      generatedTags: characters.generatedTags,
      totalWordCount: characters.totalWordCount,

      // Stats from historical view
      trendingScore: characterHistoricalStats.trendingScore,
      avgMessageCount: characterHistoricalStats.avgMessageCount,
      recentMessageCount: characterHistoricalStats.recentMessageCount,

      // Weighted trending score calculation
      weightedTrendingScore: sql<number>`
        (
          ${characterHistoricalStats.trendingScore} * 
          CASE 
            WHEN ${characterHistoricalStats.avgMessageCount} < 10 THEN 0.7
            WHEN ${characterHistoricalStats.avgMessageCount} < 20 THEN 0.85 
            ELSE 1.0
          END *
          LN(GREATEST(${characters.totalWordCount} / 1000, 1)) *
          CASE
            WHEN ${characters.gender} = 'male' THEN 3 
            ELSE 1.0
          END
        )
      `.as("weighted_trending_score"),
    })
    .from(characters)
    .innerJoin(characterHistoricalStats, eq(characters.id, characterHistoricalStats.characterId));
});

// Add this alongside your other table definitions (like storyNotes, messages, etc.)

export const storyNoteChunks = pgTable(
  "story_note_chunks",
  {
    id: serial("id").primaryKey(),
    conversationId: integer("conversation_id")
      .notNull()
      .references(() => conversations.id, { onDelete: "cascade" }),

    // Array of message IDs included in this specific chunk
    messageIds: integer("message_ids").array().notNull(),

    // The ID of the *last* message in this chunk's sequence.
    // Helps efficiently find the next chunk to process on a path.
    lastMessageId: integer("last_message_id")
      .notNull()
      .references(() => messages.id, { onDelete: "cascade" }),

    // When this chunk was processed/created
    processedAt: timestamp("processed_at").notNull().defaultNow(),
  },
  (table) => [
    // Index to quickly find the latest processed chunk for a conversation path
    index("idx_story_note_chunks_conv_last_msg").on(table.conversationId, table.lastMessageId),
    // Optional: Index to quickly find chunks containing a specific message
    // Useful if you need to invalidate based on message changes.
    index("idx_story_note_chunks_message_ids_gin").using("gin", table.messageIds),
  ],
);

export const storyNotes = pgTable(
  "story_notes",
  {
    id: bigserial("id", { mode: "number" }).primaryKey(),
    conversationId: integer("conversation_id")
      .notNull()
      .references(() => conversations.id, { onDelete: "cascade" }),
    content: text("content").notNull(),

    // *** Core Branching Logic (Keep this!) ***
    validThroughMessageId: integer("valid_through_message_id")
      .notNull()
      .references(() => messages.id, { onDelete: "cascade" }),

    // Attribution
    sourceMessageIds: integer("source_message_ids").array(),

    // *** Link to Generating Chunk ***
    sourceChunkId: integer("source_chunk_id").references(() => storyNoteChunks.id, {
      onDelete: "set null",
    }), // Add this line

    // Taxonomy
    noteType: storyNoteTypeEnum("note_type"),

    // User Controls / Display Aids
    isPinned: boolean("is_pinned").default(false).notNull(),
    importance: integer("importance").default(0).notNull(),

    replacedByNoteId: integer("replaced_by_note_id").references((): AnyPgColumn => storyNotes.id, {
      onDelete: "set null",
    }),
    changeReason: storyNoteChangeReasonEnum("change_reason"),
    isDeleted: boolean("is_deleted").default(false).notNull(),

    createdAt: timestamp("created_at").notNull().defaultNow(),
    updatedAt: timestamp("updated_at").notNull().defaultNow(),
  },
  (table) => [
    index("idx_story_notes_source_chunk").on(table.sourceChunkId),
    index("idx_story_notes_active_visible")
      .on(
        table.conversationId,
        table.validThroughMessageId,
        table.replacedByNoteId,
        table.isDeleted,
      )
      .where(sql`${table.replacedByNoteId} IS NULL AND ${table.isDeleted} = FALSE`),
    index("idx_story_notes_pinned_active")
      .on(table.conversationId, table.isPinned)
      .where(sql`${table.replacedByNoteId} IS NULL AND ${table.isDeleted} = FALSE`),
    index("idx_story_notes_source_messages_gin").using("gin", table.sourceMessageIds),
    index("idx_story_notes_type").on(table.noteType),
    index("idx_story_notes_conversation_anchor").on(
      table.conversationId,
      table.validThroughMessageId,
    ),
  ],
);

export const customVoices = pgTable(
  "custom_voices",
  {
    id: serial("id").primaryKey().notNull(),
    userId: integer("user_id")
      .references(() => users.id, { onDelete: "cascade" })
      .notNull(),
    name: text("name").notNull(),
    description: text("description"),
    s3AudioPath: text("s3_audio_path").notNull(),
    cartesiaVoiceId: text("cartesia_voice_id").notNull().unique(),
    imageUrl: text("image_url"),
    visibility: visibilityEnum("visibility").notNull().default("private"),
    isActive: boolean("is_active").default(true).notNull(),
    gender: voiceGenderEnum("gender"),
    originalLanguage: voiceLanguageEnum("original_language").notNull().default("en"),
    createdAt: timestamp("created_at").notNull().defaultNow(),
    updatedAt: timestamp("updated_at").notNull().defaultNow(),
  },
  (table) => [
    index("custom_voices_user_idx").on(table.userId),
    index("custom_voices_visibility_idx").on(table.visibility),
    index("custom_voices_active_idx").on(table.isActive),
  ],
);

// Removed duplicate characterTrendingScores - already defined as characterHistoricalStats above

export const characterTrendingScores = pgMaterializedView("character_trending_scores").as((qb) => {
  // First calculate historical daily counts
  const dailyCounts = qb.$with("daily_counts").as(
    qb
      .select({
        characterId: conversationCharacterSlots.characterId,
        dailyCount: sql<number>`COUNT(DISTINCT ${messages.conversationId})`.as("daily_count"),
        createdDate: sql<Date>`DATE(${messages.createdAt})`.as("created_date"),
      })
      .from(messages)
      .where(
        and(
          gte(messages.createdAt, sql`CURRENT_DATE - INTERVAL '30 days'`),
          lt(messages.createdAt, sql`CURRENT_DATE - INTERVAL '4 days'`),
        ),
      )
      .leftJoin(
        conversationCharacterSlots,
        eq(conversationCharacterSlots.conversationId, messages.conversationId),
      )
      .groupBy(conversationCharacterSlots.characterId, sql`DATE(${messages.createdAt})`),
  );

  // Calculate recent message counts
  const recentMessageCount = qb.$with("recent_message_count").as(
    qb
      .select({
        recentCount: sql<number>`COUNT(DISTINCT ${messages.conversationId})`.as("recent_count"),
        characterId: conversationCharacterSlots.characterId,
      })
      .from(messages)
      .innerJoin(
        conversationCharacterSlots,
        eq(conversationCharacterSlots.conversationId, messages.conversationId),
      )
      .where(
        and(
          gte(messages.createdAt, sql`CURRENT_DATE - INTERVAL '4 days'`),
          lt(messages.createdAt, sql`CURRENT_DATE`),
        ),
      )
      .groupBy(conversationCharacterSlots.characterId),
  );

  // Final trending score calculation
  const trendingScore = qb
    .with(dailyCounts, recentMessageCount)
    .select({
      characterId: characters.id,
      trendingScore: sql<number>`
        CASE
          WHEN COALESCE(STDDEV(${dailyCounts.dailyCount}), 0) > 0 THEN
            (COALESCE(${recentMessageCount.recentCount}, 0) - COALESCE(AVG(${dailyCounts.dailyCount}), 0))
            / STDDEV(${dailyCounts.dailyCount})
          WHEN COALESCE(AVG(${dailyCounts.dailyCount}), 0) = 0 AND COALESCE(${recentMessageCount.recentCount}, 0) > 0 THEN
            3
          WHEN COALESCE(AVG(${dailyCounts.dailyCount}), 0) > 0 AND COALESCE(${recentMessageCount.recentCount}, 0) = 0 THEN
            -3
          ELSE
            0
        END
      `.as("trending_score"),
      avgMessageCount: sql<number>`COALESCE(AVG(${dailyCounts.dailyCount}), 0)`.as(
        "avg_message_count",
      ),
      stdDevMessageCount: sql<number>`COALESCE(STDDEV(${dailyCounts.dailyCount}), 0)`.as(
        "stddev_message_count",
      ),
      recentMessageCount: sql<number>`COALESCE(${recentMessageCount.recentCount}, 0)`.as(
        "recent_message_count",
      ),
    })
    .from(characters)
    .leftJoin(dailyCounts, eq(dailyCounts.characterId, characters.id))
    .leftJoin(recentMessageCount, eq(recentMessageCount.characterId, characters.id))
    .groupBy(characters.id, recentMessageCount.recentCount);

  return trendingScore;
});
