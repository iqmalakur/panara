import type { SVGProps } from "react";
import { Icon } from "./Icon";

export function XIcon(props: SVGProps<SVGSVGElement>) {
  return (
    <Icon strokeWidth={2.5} {...props}>
      <path d="M7 7l10 10M17 7 7 17" />
    </Icon>
  );
}
