import type { SVGProps } from "react";
import { Icon } from "./Icon";

export function PlusIcon(props: SVGProps<SVGSVGElement>) {
  return (
    <Icon strokeWidth={2.5} {...props}>
      <path d="M7.25 12h9.5M12 7.25v9.5" />
    </Icon>
  );
}
