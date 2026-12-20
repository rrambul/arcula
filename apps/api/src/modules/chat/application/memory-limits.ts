/**
 * Hard cap on remembered facts per user. Keeps the system prompt bounded and
 * stops an old memory set from crowding out what the user says today — the
 * oldest entries are pruned once the cap is passed.
 */
export const MAX_MEMORIES_PER_USER = 40;

/** How many facts a single conversation turn may add. */
export const MAX_MEMORIES_PER_TURN = 3;

/** Longest fact that can be stored, matching `createAssistantMemorySchema`. */
export const MEMORY_CONTENT_MAX = 300;

/** Shortest fact worth storing, matching `createAssistantMemorySchema`. */
export const MEMORY_CONTENT_MIN = 3;
