import type { ReactNode } from "react";

import { type } from "@/lib/design-system";
import { cn } from "@/lib/utils";

/**
 * Long caption / body copy tucked behind a small text control.
 * Use for notes that would otherwise wrap past a couple of lines.
 */
export function CollapsibleNote({
  label = "More detail",
  children,
  className,
  bodyClassName,
}: {
  label?: string;
  children: ReactNode;
  className?: string;
  bodyClassName?: string;
}) {
  return (
    <details className={cn("group", className)}>
      <summary
        className={cn(
          type.caption,
          "cursor-pointer list-none font-semibold text-muted-foreground underline-offset-2 hover:underline [&::-webkit-details-marker]:hidden"
        )}
      >
        {label}
      </summary>
      <div
        className={cn(
          type.caption,
          "mt-1.5 max-w-prose text-muted-foreground",
          bodyClassName
        )}
      >
        {children}
      </div>
    </details>
  );
}
