import type { SVGProps } from "react";
import { Icon } from "./Icon";

export function CircleXIcon(props: SVGProps<SVGSVGElement>) {
  return (
    <Icon strokeWidth={1.8} {...props}>
      <circle cx="12" cy="12" r="9" />
      <path d="M9.75 9.75l4.5 4.5m0-4.5-4.5 4.5" />
    </Icon>
  );
}
