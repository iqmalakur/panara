import type { SVGProps } from "react";
import { Icon } from "./Icon";

const rotationByDirection = {
  right: 0,
  left: 180,
  "up-right": -45,
};

interface ArrowIconProps extends SVGProps<SVGSVGElement> {
  direction?: keyof typeof rotationByDirection;
}

export function ArrowIcon({ direction = "right", ...props }: ArrowIconProps) {
  const rotation = rotationByDirection[direction];

  return (
    <Icon {...props}>
      <path d="M4.5 12h15m-6-6 6 6-6 6" transform={`rotate(${rotation} 12 12)`} />
    </Icon>
  );
}
