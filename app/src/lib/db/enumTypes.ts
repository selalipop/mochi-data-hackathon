import type {
  characters,
  compactions,
  conversationCharacterSlots,
  conversationModeEnum,
  conversations,
  creativityLevelEnum,
  fontEnum,
  fontSizeEnum,
  genderEnum,
  languageEnum,
  messages,
  povEnum,
  quillTransactionReasonEnum,
  scenarios,
  scenarioTypeEnum,
  sexEnum,
  sharedConversations,
  storyNoteChangeReasonEnum,
  storyNotes,
  storyNoteTypeEnum,
  storyStyleEnum,
  subscriptionTierEnum,
  themeEnum,
  userCharacters,
  userPersonas,
  users,
  voiceEnum,
  voiceGenderEnum,
  voiceLanguageEnum,
  voteEnum,
} from "./schema";

export type NewUser = typeof users.$inferInsert;
export type ExistingUser = typeof users.$inferSelect;
export type NewConversation = typeof conversations.$inferInsert;
export type NewCharacter = typeof characters.$inferInsert;
export type ExistingConversation = typeof conversations.$inferSelect;
export type ExistingCompaction = typeof compactions.$inferSelect;
export type ExistingUserPersona = typeof userPersonas.$inferSelect;
export type NewUserPersona = typeof userPersonas.$inferInsert;
export type ExistingConversationWithRelations = typeof conversations.$inferSelect & {
  characters: ExistingCharacter[];
  messages: ExistingMessage[];
  compactions: ExistingCompaction[];
};
export type ExistingConversationCharacterSlot = typeof conversationCharacterSlots.$inferSelect;
export type ExistingCharacter = typeof characters.$inferSelect;
export type ExistingUserCharacter = typeof userCharacters.$inferSelect;
export type NewUserCharacter = typeof userCharacters.$inferInsert;
export type NewScenario = typeof scenarios.$inferInsert;
export type ExistingScenario = typeof scenarios.$inferSelect;
export type ExistingConversationCharacter = typeof conversationCharacterSlots.$inferSelect;
export type NewMessage = typeof messages.$inferInsert;
export type ExistingMessage = typeof messages.$inferSelect;
export type ExistingSharedConversation = typeof sharedConversations.$inferSelect;
export type SexType = (typeof sexEnum.enumValues)[number];
export type VoteType = (typeof voteEnum.enumValues)[number];
export type LanguageType = (typeof languageEnum.enumValues)[number];
export type GenderType = (typeof genderEnum.enumValues)[number];
export type StoryPovType = (typeof povEnum.enumValues)[number];
export type ScenarioType = (typeof scenarioTypeEnum.enumValues)[number];
export type AiCreativityEnumType = (typeof creativityLevelEnum.enumValues)[number];
export type FontType = (typeof fontEnum.enumValues)[number];
export type FontSizeType = (typeof fontSizeEnum.enumValues)[number];
export type SubscriptionTierType = (typeof subscriptionTierEnum.enumValues)[number];
export type UiThemeType = (typeof themeEnum.enumValues)[number];
export type VoiceEnumType = (typeof voiceEnum.enumValues)[number];
export type VoiceGenderType = (typeof voiceGenderEnum.enumValues)[number];
export type VoiceLanguageType = (typeof voiceLanguageEnum.enumValues)[number];
export type StoryStyleType = (typeof storyStyleEnum.enumValues)[number];
export type ConversationModeType = (typeof conversationModeEnum.enumValues)[number];

export type StoryNoteType = (typeof storyNoteTypeEnum.enumValues)[number];
export type QuillTransactionReason = (typeof quillTransactionReasonEnum.enumValues)[number];
export type StoryNoteChangeReason = (typeof storyNoteChangeReasonEnum.enumValues)[number];

export type ExistingStoryNote = typeof storyNotes.$inferSelect;
export type NewStoryNote = typeof storyNotes.$inferInsert;
