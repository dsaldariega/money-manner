import { Inbox } from "lucide-react";
import type { ReactNode } from "react";

export function EmptyState({ title, description, action, icon }: { title: string; description?: string; action?: ReactNode; icon?: ReactNode }) {
  return (
    <div className="flex min-w-0 flex-col items-center justify-center gap-3 rounded-mm-card border border-solid border-mm-border bg-mm-surface px-4 py-10 text-center">
      <div aria-hidden="true" className="grid size-12 place-items-center rounded-full bg-mm-hover text-mm-primary">{icon ?? <Inbox className="size-6" />}</div>
      <div>
        <h2 className="m-0 text-base font-semibold text-mm-text">{title}</h2>
        {description && <p className="mt-1 mb-0 max-w-md text-sm leading-6 text-mm-muted">{description}</p>}
      </div>
      {action}
    </div>
  );
}
