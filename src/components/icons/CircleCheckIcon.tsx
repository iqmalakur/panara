import type { SVGProps } from "react";
import { Icon } from "./Icon";

export function CircleCheckIcon(props: SVGProps<SVGSVGElement>) {
  return (
    <Icon strokeWidth={1.8} {...props}>
      <circle cx="12" cy="12" r="9" />
      <path d="M9 12.75 11.25 15 15 9.75" />
    </Icon>
  );
}
