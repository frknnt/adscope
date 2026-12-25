import { z } from "zod";

/** What the model must return for a translation. Anything else is rejected, not repaired. */
export const AiTranslationSchema = z.object({
  lines: z
    .array(
      z.object({
        id: z.string().min(1).max(12),
        text: z.string().min(1).max(600),
        /** Ids of the given platform policy cards the translated line may conflict with. */
        rule_ids: z.array(z.string().max(60)).max(5),
      }),
    )
    .min(1)
    .max(40),
});
export type AiTranslation = z.infer<typeof AiTranslationSchema>;
