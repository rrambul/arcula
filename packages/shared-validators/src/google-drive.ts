import { z } from "zod";

/** What Google sends back to the OAuth redirect page, forwarded by the web app. */
export const connectGoogleDriveSchema = z.object({
  code: z.string().min(1).max(2048),
  state: z.string().min(1).max(2048),
});

export const updateGoogleDriveSchema = z.object({
  autoSync: z.boolean(),
});

export type ConnectGoogleDriveInput = z.infer<typeof connectGoogleDriveSchema>;
export type UpdateGoogleDriveInput = z.infer<typeof updateGoogleDriveSchema>;
