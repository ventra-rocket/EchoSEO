import { z } from "zod";
import { MAX_COMPARED_DOMAINS } from "@/shared/link-profile";

const domainSchema = z.string().trim().min(1).max(2048);

export const freeBacklinksSchema = z.object({
  projectId: z.string().min(1),
  domain: domainSchema,
  competitor: domainSchema.optional(),
});

export const compareDomainsSchema = z.object({
  projectId: z.string().min(1),
  domains: z.array(domainSchema).min(1).max(MAX_COMPARED_DOMAINS),
});

/** Free link data or paid DataForSEO data; unset picks by whether a key is set. */
export const linkViewSchema = z.enum(["free", "paid"]);
export type LinkView = z.infer<typeof linkViewSchema>;
