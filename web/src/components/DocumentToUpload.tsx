import type { ReactNode } from "react";

import { ShortText } from "@/components/ShortText";
import type { GuideDocument } from "@/lib/customerGuide";

type DocumentToUploadProps = {
  document: GuideDocument;
  /** The customer's own list puts the upload here; the admin's guide has none. */
  children?: ReactNode;
};

/** One document to upload, as a list item: its name, what it is, and what it must be or show. */
export function DocumentToUpload({ document, children }: DocumentToUploadProps) {
  return (
    <li className="flex flex-col gap-1 border-t border-border py-3 first:border-t-0 first:pt-0 last:pb-0">
      <p className="text-body font-semibold text-foreground">{document.name}</p>
      <p className="text-small text-muted">{document.description}</p>
      {document.asks.map((ask) => (
        <ShortText key={ask} text={ask} className="text-small text-foreground" />
      ))}
      {children}
    </li>
  );
}
