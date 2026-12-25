import { useEffect } from "react";
import { useLocation } from "@tanstack/react-router";
import { Check, ExternalLink } from "lucide-react";
import { FormattedMessage } from "react-intl";
import {
  closeExportToSheetsModal,
  openGoogleSheetsTab,
  useExportToSheetsModalState,
} from "@/client/lib/exportToSheets";
import { Button } from "@/client/ui/button";
import { Dialog } from "@/client/ui/dialog";

export function ExportToSheetsModal() {
  const { isOpen, rowCount } = useExportToSheetsModalState();
  // Close any stale modal when the user navigates away mid-flow. Deps must
  // be `[pathname]` only — adding `isOpen` would close the modal the instant
  // it opens (the effect would fire on the open->true transition).
  const pathname = useLocation({ select: (l) => l.pathname });
  useEffect(() => {
    closeExportToSheetsModal();
  }, [pathname]);

  const handleOpenSheet = () => {
    openGoogleSheetsTab();
    closeExportToSheetsModal();
  };

  return (
    <Dialog
      open={isOpen}
      onOpenChange={(open) => {
        if (!open) closeExportToSheetsModal();
      }}
      title={
        <span className="flex items-center gap-2.5">
          <span className="grid size-7 shrink-0 place-items-center rounded-full bg-success/15 text-success">
            <Check className="size-4" aria-hidden />
          </span>
          <FormattedMessage id="common.sheets.copied" values={{ rowCount }} />
        </span>
      }
      footer={
        <Button
          data-autofocus
          iconRight={<ExternalLink />}
          onClick={handleOpenSheet}
        >
          <FormattedMessage id="common.sheets.open" />
        </Button>
      }
    >
      <p className="leading-relaxed text-muted-foreground">
        <FormattedMessage id="common.sheets.instructions" />
      </p>
    </Dialog>
  );
}
