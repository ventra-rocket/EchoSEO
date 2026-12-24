import { SearchX } from "lucide-react";
import { useIntl } from "react-intl";
import type { MessageId } from "@/client/i18n/messages";
import { Empty } from "@/client/ui/empty";

export function EmptyTableState({ labelId }: { labelId: MessageId }) {
  const intl = useIntl();
  return (
    <Empty
      role="status"
      icon={<SearchX />}
      title={intl.formatMessage({ id: labelId })}
    />
  );
}
