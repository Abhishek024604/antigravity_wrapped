export interface UserPrivacySettings {
  hideWorkspaceNames: boolean;
  hideSessionTitles: boolean;
  workspaceAliases: Record<string, string>;
  excludedWorkspaceIds: string[];
  customFrom: string;
  customTo: string;
}

export type ViewMode = "story" | "overview";
