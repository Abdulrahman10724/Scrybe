import { z } from "zod";

// The same limits as the server.
export const workspaceSchema = z.object({
  title: z.string().trim().min(2, "Use at least 2 characters").max(120, "Use 120 characters or fewer"),
  description: z.string().trim().max(500, "Use 500 characters or fewer").optional(),
});
