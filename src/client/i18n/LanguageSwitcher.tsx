import { useIntl } from "react-intl";
import { Languages } from "lucide-react";
import { SUPPORTED_LOCALES, type Locale } from "@/client/i18n/config";
import type { MessageId } from "@/client/i18n/messages";
import { useLocale } from "@/client/i18n/I18nProvider";
import { Button } from "@/client/ui/button";
import { Menu } from "@/client/ui/menu";

const LOCALE_LABEL_ID: Record<Locale, MessageId> = {
  en: "language.english",
  vi: "language.vietnamese",
};

/** Topbar menu to switch the UI language. Persists the choice + re-renders. */
export function LanguageSwitcher() {
  const intl = useIntl();
  const { locale, setLocale } = useLocale();
  const label = intl.formatMessage({ id: "language.switchLabel" });

  return (
    <Menu
      align="end"
      aria-label={label}
      trigger={
        <Button
          variant="ghost"
          size="lg"
          className="rounded-full"
          icon={<Languages />}
          aria-label={label}
        />
      }
      items={SUPPORTED_LOCALES.map((code) => ({
        id: code,
        kind: "radio",
        checked: code === locale,
        label: intl.formatMessage({ id: LOCALE_LABEL_ID[code] }),
      }))}
      onSelect={(item) => {
        const next = SUPPORTED_LOCALES.find((code) => code === item.id);
        if (next) setLocale(next);
      }}
    />
  );
}
