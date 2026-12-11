import { SpinnerIcon } from "@/components/icons/SpinnerIcon";

interface LoadingScreenProps {
  message?: string;
  className?: string;
}

export function LoadingScreen({
  message = "Memuat data...",
  className = "min-h-[60vh]",
}: LoadingScreenProps) {
  return (
    <div role="status" className={`flex flex-col items-center justify-center gap-4 ${className}`}>
      <SpinnerIcon className="size-16 text-primary" />
      <p className="text-sm font-medium text-ink-muted">{message}</p>
    </div>
  );
}
