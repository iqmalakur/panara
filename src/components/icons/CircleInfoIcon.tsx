import type { SVGProps } from "react";
import { Icon } from "./Icon";

export function CircleInfoIcon(props: SVGProps<SVGSVGElement>) {
  return (
    <Icon strokeWidth={1.8} {...props}>
      <circle cx="12" cy="12" r="9" />
      <path d="M11.25 11.25l.041-.02a.75.75 0 0 1 1.063.852l-.708 2.836a.75.75 0 0 0 1.063.853l.041-.021" />
      <path d="M12 8.25h.008v.008H12V8.25Z" />
    </Icon>
  );
}
