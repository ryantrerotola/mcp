import { z } from "zod";

export const WebPageSourceSchema = z.object({
  type: z.literal("web-page"),
  url: z.string().url(),
  selector: z.string().optional(),
  headers: z.record(z.string()).optional(),
});

export const ApiSourceSchema = z.object({
  type: z.literal("api"),
  url: z.string().url(),
  method: z.enum(["GET", "POST"]).default("GET"),
  headers: z.record(z.string()).optional(),
  body: z.unknown().optional(),
  jmesPath: z.string().optional(),
});

export const RssSourceSchema = z.object({
  type: z.literal("rss"),
  url: z.string().url(),
  maxItems: z.number().int().positive().default(10),
});

export const SourceSchema = z.discriminatedUnion("type", [
  WebPageSourceSchema,
  ApiSourceSchema,
  RssSourceSchema,
]);

export const EmailNotificationSchema = z.object({
  type: z.literal("email"),
  to: z.string().email(),
  subject: z.string().optional(),
});

export const NotificationSchema = z.discriminatedUnion("type", [
  EmailNotificationSchema,
]);

export const AgentConfigSchema = z.object({
  name: z.string().min(1),
  description: z.string().optional(),
  enabled: z.boolean().default(true),
  schedule: z.string().min(1),
  source: SourceSchema,
  prompt: z.string().min(1),
  notifications: z.array(NotificationSchema).min(1),
  guardrails: z
    .object({
      maxContentLength: z.number().int().positive().default(50_000),
      requireConfirmation: z.boolean().default(false),
      allowedDomains: z.array(z.string()).optional(),
      blockedKeywords: z.array(z.string()).optional(),
    })
    .default({}),
});

export type WebPageSource = z.infer<typeof WebPageSourceSchema>;
export type ApiSource = z.infer<typeof ApiSourceSchema>;
export type RssSource = z.infer<typeof RssSourceSchema>;
export type Source = z.infer<typeof SourceSchema>;
export type EmailNotification = z.infer<typeof EmailNotificationSchema>;
export type Notification = z.infer<typeof NotificationSchema>;
export type AgentConfig = z.infer<typeof AgentConfigSchema>;
