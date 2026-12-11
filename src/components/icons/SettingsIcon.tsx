import type { SVGProps } from "react";
import { Icon } from "./Icon";

export function SettingsIcon(props: SVGProps<SVGSVGElement>) {
  return (
    <Icon {...props}>
      <path d="M4 7h7m4 0h5 M4 17h3m4 0h9 M11 4v6 M7 14v6" />
    </Icon>
  );
}
