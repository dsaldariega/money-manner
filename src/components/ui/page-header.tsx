import type { ReactNode } from "react";

export function PageHeader({ title, description, actions }: { title: string; description?: string; actions?: ReactNode }) {
  return (
    <header className="flex min-w-0 flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
      <div className="min-w-0">
        <h1 className="m-0 text-2xl font-bold tracking-tight text-mm-text sm:text-3xl">{title}</h1>
        {description && <p className="mt-1 mb-0 max-w-2xl text-sm leading-6 text-mm-muted">{description}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2 lg:max-w-[55%]">{actions}</div>}
    </header>
  );
}
