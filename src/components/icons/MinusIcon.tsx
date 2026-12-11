import type { SVGProps } from "react";
import { Icon } from "./Icon";

export function MinusIcon(props: SVGProps<SVGSVGElement>) {
  return (
    <Icon strokeWidth={2.5} {...props}>
      <path d="M7.25 12h9.5" />
    </Icon>
  );
}
