import {
  IconDevices as Devices,
  IconDownload as Download,
  IconWorld as Globe,
  IconBrandGoogleDrive as GoogleDriveLogo,
  IconUser as User,
  IconUsers as Users,
  IconBulb as Lightbulb,
  IconLock as LockKey,
  IconPalette as Palette,
  IconAlertOctagon as WarningOctagon,
  IconSparkles as Sparkles,
  type Icon,
} from "@tabler/icons-react";

export interface SettingsSection {
  id: string;
  labelKey: string;
  icon: Icon;
  /** Shown only to an admin of the install. */
  adminOnly?: boolean;
}

/** The settings page's sections, in page order: the jump nav maps over these. */
export const SETTINGS_SECTIONS: SettingsSection[] = [
  { id: "profile", labelKey: "sections.profile", icon: User },
  { id: "users", labelKey: "sections.users", icon: Users, adminOnly: true },
  { id: "appearance", labelKey: "sections.appearance", icon: Palette },
  { id: "language", labelKey: "sections.language", icon: Globe },
  { id: "tips", labelKey: "sections.tips", icon: Lightbulb },
  { id: "password", labelKey: "sections.password", icon: LockKey },
  { id: "devices", labelKey: "sections.devices", icon: Devices },
  { id: "ai", labelKey: "sections.ai", icon: Sparkles },
  { id: "google-drive", labelKey: "sections.drive", icon: GoogleDriveLogo },
  { id: "data", labelKey: "sections.data", icon: Download },
  { id: "danger", labelKey: "sections.danger", icon: WarningOctagon },
];

const MEMBER_SECTIONS = SETTINGS_SECTIONS.filter((section) => !section.adminOnly);

/**
 * The sections this user sees: the admin-only ones drop out for everyone else.
 * Always the same array for the same answer, so the nav's observer is not rebuilt on every render.
 */
export function settingsSectionsFor(isAdmin: boolean): SettingsSection[] {
  return isAdmin ? SETTINGS_SECTIONS : MEMBER_SECTIONS;
}
