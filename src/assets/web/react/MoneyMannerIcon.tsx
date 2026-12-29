import type { SVGProps } from "react";

/** Double-M monogram. The surrounding surface supplies the foreground color. */
export function MoneyMannerIcon(props: SVGProps<SVGSVGElement>) {
  return (
    <svg viewBox="0 0 24 24" {...props}>
      <path d="M3 18V6l4.5 6L12 6v12M12 6l4.5 6L21 6v12" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}
