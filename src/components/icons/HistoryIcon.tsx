import type { SVGProps } from "react";
import { Icon } from "./Icon";

export function HistoryIcon(props: SVGProps<SVGSVGElement>) {
  return (
    <Icon {...props}>
      <path d="M3 12a9 9 0 1 1 2.6 6.4 M3 6v6h6 M12 7.5V12l3 1.5" />
    </Icon>
  );
}
