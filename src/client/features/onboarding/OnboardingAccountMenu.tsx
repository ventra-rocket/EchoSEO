import { Settings, User } from "lucide-react";
import { useIntl } from "react-intl";
import { ThemePreferenceMenuItems } from "@/client/components/ThemePreferenceMenuItems";
import { buttonClass } from "@/client/ui/button";
import { signOutAndRedirect } from "@/lib/auth-client";

// Account dropdown shared by the onboarding wizard and the onboarding chat so a
// signed-in user can reach Settings / theme / sign out from either surface.
// Fixed top-right; renders nothing until we know the user's email.
//
// Reuses the shell's account.* message ids (see src/client/layout/AppShell.tsx
// AccountMenu) rather than spelling the same three facts again under a new
// onboardingChat.* id: this menu's aria-label, "Settings" and "Sign out" are
// the exact same facts as the app shell's account menu.
export function OnboardingAccountMenu({
  email,
}: {
  email: string | undefined;
}) {
  const intl = useIntl();
  if (!email) return null;

  return (
    <div className="fixed top-4 right-4 z-20">
      <div className="dropdown dropdown-end">
        <button
          type="button"
          tabIndex={0}
          className={buttonClass("secondary", "lg", true, "rounded-full")}
          aria-label={intl.formatMessage({ id: "account.menuLabel" })}
        >
          <User aria-hidden="true" />
        </button>
        <ul
          tabIndex={0}
          className="dropdown-content menu z-20 mt-2 w-60 border border-border bg-popover p-2"
        >
          <li className="menu-title max-w-full">
            <span className="truncate text-foreground" data-ph-mask>
              {email}
            </span>
          </li>
          <li>
            <a href="/settings" className="flex items-center gap-2">
              <Settings className="size-4" />
              {intl.formatMessage({ id: "account.settings" })}
            </a>
          </li>
          <ThemePreferenceMenuItems />
          <li>
            <button type="button" onClick={() => signOutAndRedirect()}>
              {intl.formatMessage({ id: "account.signOut" })}
            </button>
          </li>
        </ul>
      </div>
    </div>
  );
}
