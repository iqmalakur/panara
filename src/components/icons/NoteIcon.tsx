import type { SVGProps } from "react";
import { Icon } from "./Icon";

interface NoteIconProps extends SVGProps<SVGSVGElement> {
  variant?: "plain" | "add";
}

export function NoteIcon({ variant = "plain", ...props }: NoteIconProps) {
  const showPlus = variant === "add";

  return (
    <Icon strokeWidth={1.7} {...props}>
      <g transform={showPlus ? undefined : "translate(3 0)"}>
        <path d="M5 3h6l4 4v12a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2Z" />
        <path d="M11 3v4h4M6.5 11h5M6.5 15h5" />
      </g>
      {showPlus && <path d="M19 13v6m-3-3h6" data-testid="end-note-plus" />}
    </Icon>
  );
}
