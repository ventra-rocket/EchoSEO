import { SafeExternalLink } from "@/client/components/SafeExternalLink";
import { TABLE_LINK_CLASS } from "@/client/features/domain/components/tableStyles";
import { cn } from "@/client/ui/lib/utils";
import { extractUrlPath, truncateMiddle } from "./backlinksPageUtils";

export function BacklinksSourceLink({
  url,
  maxLength,
  muted = false,
}: {
  url: string;
  maxLength: number;
  muted?: boolean;
}) {
  return (
    <SafeExternalLink
      url={url}
      label={truncateMiddle(extractUrlPath(url), maxLength)}
      className={cn(
        TABLE_LINK_CLASS,
        "break-all",
        muted && "text-[13px] text-muted-foreground",
      )}
    />
  );
}
