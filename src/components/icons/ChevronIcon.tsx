import type { SVGProps } from "react";
import { Icon } from "./Icon";

interface ChevronIconProps extends SVGProps<SVGSVGElement> {
  direction?: "right" | "down";
}

export function ChevronIcon({ direction = "right", ...props }: ChevronIconProps) {
  return (
    <Icon {...props}>
      <path d="M9 6l6 6-6 6" transform={direction === "down" ? "rotate(90 12 12)" : undefined} />
    </Icon>
  );
}
