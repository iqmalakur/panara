import type { SVGProps } from "react";
import { Icon } from "./Icon";

interface TargetIconProps extends SVGProps<SVGSVGElement> {
  variant?: "outline" | "badge";
}

export function TargetIcon({ variant = "outline", ...props }: TargetIconProps) {
  if (variant === "badge") {
    return (
      <Icon viewBox="0 0 52 52" strokeWidth={1} {...props}>
        <circle cx="26" cy="26" r="25.5" className="fill-primary-soft" strokeOpacity={0.25} />
        <circle cx="26" cy="26" r="15.5" strokeOpacity={0.5} />
        <circle cx="26" cy="26" r="6" fill="currentColor" stroke="none" />
      </Icon>
    );
  }

  return (
    <Icon {...props}>
      <path d="M12 12h.01 M16 12a4 4 0 1 1-8 0 4 4 0 0 1 8 0Z M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0Z" />
    </Icon>
  );
}
