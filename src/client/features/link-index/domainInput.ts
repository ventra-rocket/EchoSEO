import { getDomain } from "tldts";
import { normalizeDomainTarget } from "@/client/features/domain/utils";

/** "https://blog.example.com/x" to "example.com"; null when it is no domain. */
export function toRegistrableDomain(input: string): string | null {
  const target = normalizeDomainTarget(input);
  return target && getDomain(target);
}
