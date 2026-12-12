import type { WidgetPropsSet } from "./model/widget-props";

export const WIDGET_NAMES = {
  needsYou: "GestiaPHNeedsYou",
  favoriteAgents: "GestiaPHFavoriteAgents",
  recentChats: "GestiaPHRecentChats",
  routines: "GestiaPHRoutines",
  agentActions: "GestiaPHAgentActions",
} as const;

export interface WidgetKitConfiguration {
  agents: { name: string; value: string }[];
}

export interface WidgetKit {
  dir: string;
  update(set: WidgetPropsSet, now: number): void;
  configure(options: WidgetKitConfiguration): void;
}

export type WidgetKitLoader = () => WidgetKit | null;
