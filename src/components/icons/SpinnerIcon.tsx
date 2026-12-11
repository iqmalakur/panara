import type { SVGProps } from "react";
import { Icon } from "./Icon";

export function SpinnerIcon(props: SVGProps<SVGSVGElement>) {
  return (
    <Icon strokeWidth={1} {...props}>
      <g strokeWidth={0.7} strokeOpacity={0.26}>
        <circle cx="12" cy="12" r="10.5" />
        <circle cx="12" cy="12" r="8" />
      </g>
      <path
        d="M12 1.5a10.5 10.5 0 0 1 10.5 10.5"
        className="origin-center motion-safe:animate-spin"
        style={{ animationDuration: "2.5s" }}
      />
      <path
        d="M12 20a8 8 0 0 1-8-8"
        strokeWidth={0.75}
        strokeOpacity={0.7}
        className="origin-center motion-safe:animate-spin"
        style={{ animationDuration: "1.8s", animationDirection: "reverse" }}
      />
      <circle cx="12" cy="12" r="1.75" fill="currentColor" stroke="none" />
    </Icon>
  );
}
