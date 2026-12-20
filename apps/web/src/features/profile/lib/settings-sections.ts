import {
  IconDownload as Download,
  IconWorld as Globe,
  IconBrandGoogleDrive as GoogleDriveLogo,
  IconUser as User,
  IconBulb as Lightbulb,
  IconLock as LockKey,
  IconAlertOctagon as WarningOctagon,
  type Icon,
} from "@tabler/icons-react";

/** The settings page's sections, in page order: the jump nav and its skeleton map over these. */
export const SETTINGS_SECTIONS: { id: string; labelKey: string; icon: Icon }[] = [
  { id: "profile", labelKey: "sections.profile", icon: User },
  { id: "language", labelKey: "sections.language", icon: Globe },
  { id: "tips", labelKey: "sections.tips", icon: Lightbulb },
  { id: "password", labelKey: "sections.password", icon: LockKey },
  { id: "google-drive", labelKey: "sections.drive", icon: GoogleDriveLogo },
  { id: "data", labelKey: "sections.data", icon: Download },
  { id: "danger", labelKey: "sections.danger", icon: WarningOctagon },
];
