import { ArrowLeft } from "lucide-react";

type BackLinkProps = {
  label: string;
  onSelect: () => void;
};

/** A quiet way back to the view this one came from. */
export function BackLink({ label, onSelect }: BackLinkProps) {
  return (
    <button
      type="button"
      onClick={onSelect}
      className="flex w-fit items-center gap-2 rounded-sm text-control font-medium text-muted transition hover:text-foreground"
    >
      <ArrowLeft aria-hidden />
      {label}
    </button>
  );
}
