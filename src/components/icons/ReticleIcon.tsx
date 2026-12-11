import type { SVGProps } from "react";
import { Icon } from "./Icon";

export function ReticleIcon(props: SVGProps<SVGSVGElement>) {
  return (
    <Icon viewBox="0 0 25 25" stroke="#172c23" strokeWidth={2} strokeLinecap="butt" {...props}>
      <circle cx="12.5" cy="12.5" r="12.5" stroke="#fff" strokeWidth={4} />
      <circle cx="12.5" cy="12.5" r="11.5" />
      <path d="M6 12.5h13M12.5 6v13" strokeWidth={1} />
    </Icon>
  );
}
