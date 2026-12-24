import { FormattedMessage } from "react-intl";
import { Alert } from "@/client/ui/alert";
import { Button } from "@/client/ui/button";
import { Dialog } from "@/client/ui/dialog";

export function DeleteSavedKeywordsDialog({
  selectedCount,
  error,
  isPending,
  onClose,
  onConfirm,
}: {
  selectedCount: number;
  error: string | null;
  isPending: boolean;
  onClose: () => void;
  onConfirm: () => void;
}) {
  return (
    <Dialog
      sheet
      open
      onOpenChange={onClose}
      title={<FormattedMessage id="saved.deleteModal.title" />}
      description={
        <FormattedMessage
          id="saved.deleteModal.body"
          values={{ count: selectedCount }}
        />
      }
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            <FormattedMessage id="common.action.cancel" />
          </Button>
          <Button variant="destructive" loading={isPending} onClick={onConfirm}>
            <FormattedMessage
              id="saved.deleteModal.confirm"
              values={{ count: selectedCount }}
            />
          </Button>
        </>
      }
    >
      {error ? <Alert tone="danger">{error}</Alert> : null}
    </Dialog>
  );
}
