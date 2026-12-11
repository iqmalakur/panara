"use client";

import { useEffect, useId, useRef, type ComponentType, type RefObject, type SVGProps } from "react";
import { CircleCheckIcon } from "@/components/icons/CircleCheckIcon";
import { CircleInfoIcon } from "@/components/icons/CircleInfoIcon";
import { CircleXIcon } from "@/components/icons/CircleXIcon";
import { WarningIcon } from "@/components/icons/WarningIcon";

export interface AlertProps {
  title: string;
  show: boolean;
  message?: string;
  confirmText?: string;
  cancelText?: string;
  type?: "warning" | "success" | "danger" | "info";
  pending?: boolean;
  dismissible?: boolean;
  fallbackFocusRef?: RefObject<HTMLElement | null>;
  onCancel?: () => void;
  onDismiss?: () => void;
  onConfirm?: () => void | Promise<void>;
}

const typeConfig: Record<
  NonNullable<AlertProps["type"]>,
  {
    icon: ComponentType<SVGProps<SVGSVGElement>>;
    iconBg: string;
    iconColor: string;
  }
> = {
  warning: {
    icon: WarningIcon,
    iconBg: "bg-amber-100 dark:bg-amber-500/20",
    iconColor: "text-amber-800 dark:text-amber-300",
  },
  danger: {
    icon: CircleXIcon,
    iconBg: "bg-red-100 dark:bg-red-500/20",
    iconColor: "text-red-700 dark:text-red-300",
  },
  success: {
    icon: CircleCheckIcon,
    iconBg: "bg-emerald-100 dark:bg-emerald-500/20",
    iconColor: "text-emerald-700 dark:text-emerald-300",
  },
  info: {
    icon: CircleInfoIcon,
    iconBg: "bg-sky-100 dark:bg-sky-500/20",
    iconColor: "text-sky-700 dark:text-sky-300",
  },
};

export const Alert = ({
  title,
  show,
  message,
  confirmText = "Konfirmasi",
  cancelText = "Batal",
  type = "warning",
  pending = false,
  dismissible = true,
  fallbackFocusRef,
  onCancel,
  onDismiss,
  onConfirm,
}: AlertProps) => {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const cancelRef = useRef<HTMLButtonElement>(null);
  const confirmRef = useRef<HTMLButtonElement>(null);
  const titleId = useId();
  const messageId = useId();
  const focusConfirm = !dismissible && type !== "danger";

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!show || !dialog) return;
    const trigger = document.activeElement;
    const fallback = fallbackFocusRef?.current;

    dialog.showModal();
    if (focusConfirm) confirmRef.current?.focus();

    return () => {
      if (dialog.open) dialog.close();
      if (trigger instanceof HTMLElement && trigger.isConnected && trigger !== document.body) {
        trigger.focus();
      } else if (fallback?.isConnected) {
        fallback.focus();
      }
    };
  }, [show, fallbackFocusRef, focusConfirm]);

  if (!show) {
    return null;
  }

  const { icon: AlertIcon, iconBg, iconColor } = typeConfig[type];
  const confirmColor = type === "danger"
    ? "bg-red-700 text-white dark:bg-red-300 dark:text-red-950"
    : "bg-primary text-on-primary";

  return (
    <dialog
      ref={dialogRef}
      closedby={dismissible ? undefined : "none"}
      aria-modal="true"
      aria-busy={pending}
      aria-labelledby={titleId}
      aria-describedby={message ? messageId : undefined}
      onCancel={(event) => {
        event.preventDefault();
        if (dismissible && !pending) (onDismiss ?? onCancel)?.();
      }}
      onKeyDown={(event) => {
        if (event.key !== "Tab" || pending) return;
        const boundary = event.shiftKey ? cancelRef.current : confirmRef.current;
        if (document.activeElement !== boundary) return;
        event.preventDefault();
        (event.shiftKey ? confirmRef.current : cancelRef.current)?.focus();
      }}
      className="fixed inset-x-0 top-auto bottom-0 m-0 max-h-[calc(100dvh_-_1rem)] w-full
        max-w-none overflow-y-auto overscroll-contain rounded-t-3xl border border-line bg-surface
        p-5 pb-[calc(1.25rem_+_env(safe-area-inset-bottom))] text-ink shadow-2xl
        backdrop:bg-black/55 sm:inset-0 sm:m-auto sm:w-[calc(100%_-_2rem)] sm:max-w-md
        sm:rounded-2xl sm:p-6"
    >
      <div className="flex flex-col items-start gap-4">
        <span
          className={`grid size-10 place-items-center rounded-xl ${iconBg} ${iconColor}`}
        >
          <AlertIcon className="size-5" />
        </span>

        <div>
          <h2 id={titleId} className="wrap-anywhere text-xl font-bold tracking-tight text-ink">
            {title}
          </h2>
          {message && (
            <p
              id={messageId}
              aria-live={dismissible ? undefined : "polite"}
              className="mt-2 wrap-anywhere text-sm leading-relaxed text-ink-muted"
            >
              {message}
            </p>
          )}
        </div>

        <div className="mt-1 grid w-full grid-cols-2 gap-2 sm:gap-3">
          <button
            ref={cancelRef}
            type="button"
            disabled={pending}
            className="min-h-11 cursor-pointer rounded-xl border border-line bg-surface px-2 py-2
              text-sm font-semibold text-ink hover:bg-surface-muted disabled:cursor-wait disabled:opacity-60"
            onClick={onCancel}
          >
            {cancelText}
          </button>
          <button
            ref={confirmRef}
            type="button"
            disabled={pending}
            className={`min-h-11 cursor-pointer rounded-xl px-2 py-2 text-sm font-semibold
              hover:brightness-110 disabled:cursor-wait disabled:opacity-60 ${confirmColor}`}
            onClick={onConfirm}
          >
            <span role={pending ? "status" : undefined}>
              {pending ? "Memproses..." : confirmText}
            </span>
          </button>
        </div>
      </div>
    </dialog>
  );
};
