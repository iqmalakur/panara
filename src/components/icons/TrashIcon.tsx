import type { SVGProps } from "react";
import { Icon } from "./Icon";

export function TrashIcon(props: SVGProps<SVGSVGElement>) {
  return (
    <Icon strokeWidth={1.7} {...props}>
      <path d="M3 6h18M9 6V3h6v3m4 0-1 14H6L5 6m5 4v6m4-6v6" />
    </Icon>
  );
}
