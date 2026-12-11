import { HistoryIcon } from "@/components/icons/HistoryIcon";
import { SettingsIcon } from "@/components/icons/SettingsIcon";
import { TargetIcon } from "@/components/icons/TargetIcon";

export const navItem = [
  {
    label: "Latihan",
    url: "/",
    icon: TargetIcon,
  },
  {
    label: "Riwayat",
    url: "/history",
    icon: HistoryIcon,
  },
  {
    label: "Pengaturan",
    url: "/setting",
    icon: SettingsIcon,
  },
];
