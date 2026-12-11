import type { ComponentPropsWithRef } from "react";
import { ChevronIcon } from "@/components/icons/ChevronIcon";
import styles from "./Select.module.css";

type SelectProps = Omit<ComponentPropsWithRef<"select">, "multiple" | "size">;

export function Select(props: SelectProps) {
  return (
    <span className={styles.select}>
      <select {...props} />
      <ChevronIcon direction="down" strokeWidth={2.25} className={styles.chevron} />
    </span>
  );
}
