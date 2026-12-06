import { z } from "zod";

export const AntigravitySourceSchema = z.enum(["hub", "ide", "cli", "unknown"]);

export const ConfidenceStatusSchema = z.enum([
  "measured",
  "derived",
  "estimated",
  "unavailable"
]);

export const TaskCategoryIdSchema = z.enum([
  "coding",
  "debugging",
  "refactoring",
  "testing",
  "research",
  "documentation",
  "other"
]);

export const SessionSignalsSchema = z.object({
  toolCallCounts: z.record(z.string(), z.number().int().nonnegative()),
  categoryMatches: z.object({
    coding: z.number().int().nonnegative(),
    debugging: z.number().int().nonnegative(),
    refactoring: z.number().int().nonnegative(),
    testing: z.number().int().nonnegative(),
    research: z.number().int().nonnegative(),
    documentation: z.number().int().nonnegative()
  })
});

export const NormalizedEventSchema = z.object({
  id: z.string().min(1),
  sessionId: z.string().min(1),
  stepIndex: z.number().int().nonnegative().optional(),
  timestamp: z.string().datetime({ offset: true }).optional(),
  role: z.enum(["user", "assistant", "tool", "system", "unknown"]).optional(),
  model: z.string().min(1).optional(),
  eventType: z.string().min(1).optional(),
  promptTokens: z.number().nonnegative().optional(),
  outputTokens: z.number().nonnegative().optional(),
  cachedTokens: z.number().nonnegative().optional(),
  reasoningTokens: z.number().nonnegative().optional(),
  toolNames: z.array(z.string()).optional()
});

export const NormalizedSessionSchema = z.object({
  id: z.string().min(1),
  source: AntigravitySourceSchema,
  adapterId: z.string().min(1),
  startedAt: z.string().datetime({ offset: true }).optional(),
  endedAt: z.string().datetime({ offset: true }).optional(),
  workspaceId: z.string().min(1).optional(),
  workspaceLabel: z.string().min(1).optional(),
  title: z.string().optional(),
  events: z.array(NormalizedEventSchema),
  signals: SessionSignalsSchema.optional()
});

export const NormalizedDatasetSchema = z.object({
  schemaVersion: z.number().int().positive(),
  generatedAt: z.string().datetime({ offset: true }),
  dateRange: z.object({
    from: z.string().optional(),
    to: z.string().optional()
  }),
  sessions: z.array(NormalizedSessionSchema),
  warnings: z.array(z.string())
});

export const TranscriptToolCallSchema = z
  .object({
    name: z.string().optional(),
    args: z.record(z.string(), z.unknown()).optional()
  })
  .passthrough();

export const TranscriptLineSchema = z
  .object({
    step_index: z.number().int().nonnegative().optional(),
    source: z.string().optional(),
    type: z.string().optional(),
    status: z.string().optional(),
    created_at: z.string().optional(),
    model: z.string().optional(),
    input_tokens: z.number().nonnegative().optional(),
    output_tokens: z.number().nonnegative().optional(),
    cache_read_tokens: z.number().nonnegative().optional(),
    cached_tokens: z.number().nonnegative().optional(),
    reasoning_tokens: z.number().nonnegative().optional(),
    thought_tokens: z.number().nonnegative().optional(),
    tool_calls: z.array(TranscriptToolCallSchema).optional(),
    content: z.string().optional(),
    thinking: z.string().optional(),
    truncated_fields: z.array(z.string()).optional(),
    error: z.unknown().optional(),
    error_code: z.unknown().optional(),
    exit_code: z.number().optional()
  })
  .passthrough();

export const ExportCardIdSchema = z.enum([
  "card-1",
  "card-2",
  "card-3",
  "card-4",
  "card-5",
  "card-6",
  "card-7",
  "card-8",
  "card-9",
  "card-10",
  "all"
]);

export const ExportRequestSchema = z.object({
  cardId: ExportCardIdSchema,
  format: z.enum(["png", "pdf", "json"]),
  aspect: z.enum(["portrait", "square", "landscape"]).default("portrait"),
  publicSafe: z.boolean().default(false),
  hideWorkspaceNames: z.boolean().default(false),
  hideSessionTitles: z.boolean().default(true),
  includeAttribution: z.boolean().default(true),
  workspaceAliases: z.record(z.string(), z.string().max(60)).optional()
});

export type ExportRequest = z.infer<typeof ExportRequestSchema>;
