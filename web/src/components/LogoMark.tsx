import { cn } from "@/lib/cn";

type LogoMarkProps = {
  className?: string;
};

/** The Casefile mark. Decorative: the wordmark or a heading beside it names the product. */
export function LogoMark({ className }: LogoMarkProps) {
  return <img src="/logo-mark.svg" alt="" className={cn("shrink-0", className)} />;
}
