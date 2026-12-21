import type { ReactNode } from "react";

import { Label } from "@/components/ui/label";
import { cn } from "@/lib/cn";

/** The attributes that tie a control to its label, hint and error. */
export type FieldControlProps = {
  id: string;
  "aria-invalid": boolean;
  "aria-describedby": string;
};

type FormFieldProps = {
  id: string;
  label: string;
  hint: string;
  error: string | undefined;
  isOptional?: boolean;
  className?: string;
  children: (control: FieldControlProps) => ReactNode;
};

/** One form field: its label, the control, a hint, and the error in place of the hint. */
export function FormField({
  id,
  label,
  hint,
  error,
  isOptional = false,
  className,
  children,
}: FormFieldProps) {
  const messageId = `${id}-message`;
  const hasError = error !== undefined;
  const message = hasError ? error : hint;

  return (
    <div className={cn("flex flex-col gap-2", className)}>
      <Label htmlFor={id}>
        {label}
        {isOptional && <span className="font-normal text-faint">(optional)</span>}
      </Label>

      {children({ id, "aria-invalid": hasError, "aria-describedby": messageId })}

      <p id={messageId} className={cn("text-small text-faint", hasError && "text-fail")}>
        {message}
      </p>
    </div>
  );
}
