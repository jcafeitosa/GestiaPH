import type { DashboardCard } from "@gestiaph/contracts/ipc";
import { currentText } from "@gestiaph/ui/text";

export function dashboardUpdatePrompt(card: DashboardCard): string {
  return currentText().t("dashboard.askUpdate.prompt", { title: card.title, id: card.id });
}
