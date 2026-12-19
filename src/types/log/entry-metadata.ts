import type { z } from "zod";

import type { metadataResponseSchema } from "@/schemas/log/metadata-response";

export type EntryMetadata = z.infer<typeof metadataResponseSchema>["data"];
