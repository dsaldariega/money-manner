import type { ReactNode } from "react";

export function PageHeader({ title, description, actions }: { title: string; description?: string; actions?: ReactNode }) {
  return (
    <header className="flex w-full min-w-0 max-w-full flex-col gap-3 @3xl:flex-row @3xl:items-center @3xl:justify-between">
      <div className="min-w-0">
        <h1 className="m-0 text-mm-page font-semibold tracking-tight text-mm-text">{title}</h1>
        {description && <p className="mt-1 mb-0 max-w-2xl text-base leading-relaxed text-mm-muted">{description}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2 @3xl:max-w-[55%]">{actions}</div>}
    </header>
  );
}
