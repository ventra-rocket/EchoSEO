import type { MenuSelectEvent } from "@/client/ui/menu";

/**
 * Whether a picked menu link should go through the router. If so, the browser's
 * own navigation is cancelled; a click with a modifier key keeps it, so the link
 * still opens in a new tab or window.
 */
export function opensInApp(event: MenuSelectEvent): boolean {
  if (event.metaKey || event.ctrlKey || event.shiftKey) return false;
  event.preventDefault();
  return true;
}
