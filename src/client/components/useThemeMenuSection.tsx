import type { ReactNode } from "react";
import { Monitor, Moon, Sun } from "lucide-react";
import { useIntl } from "react-intl";
import type { MessageId } from "@/client/i18n/messages";
import { type ThemePreference, useThemePreference } from "@/client/lib/theme";
import type { MenuSection } from "@/client/ui/menu";

const THEME_OPTIONS: {
  id: string;
  value: ThemePreference;
  labelId: MessageId;
  icon: ReactNode;
}[] = [
  {
    id: "theme:system",
    value: "system",
    labelId: "common.theme.system",
    icon: <Monitor />,
  },
  {
    id: "theme:light",
    value: "light",
    labelId: "common.theme.light",
    icon: <Sun />,
  },
  {
    id: "theme:dark",
    value: "dark",
    labelId: "common.theme.dark",
    icon: <Moon />,
  },
];

/**
 * The theme choice as a section of an account menu. `select` takes any picked
 * row and ignores the ones that are not a theme. The menu stays open, so a theme
 * can be tried before leaving.
 */
export function useThemeMenuSection(): {
  section: MenuSection;
  select: (itemId: string) => void;
} {
  const intl = useIntl();
  const { themePreference, setThemePreference } = useThemePreference();

  return {
    section: {
      id: "theme",
      label: intl.formatMessage({ id: "common.theme.title" }),
      items: THEME_OPTIONS.map((option) => ({
        id: option.id,
        kind: "radio",
        checked: option.value === themePreference,
        keepOpen: true,
        icon: option.icon,
        label: intl.formatMessage({ id: option.labelId }),
      })),
    },
    select: (itemId) => {
      const option = THEME_OPTIONS.find((entry) => entry.id === itemId);
      if (option) setThemePreference(option.value);
    },
  };
}
