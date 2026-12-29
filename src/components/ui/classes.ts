/** Join complete, statically detectable Tailwind classes. Do not construct utility names dynamically. */
export function cx(...values: Array<string | false | null | undefined>) {
  return values.filter(Boolean).join(" ");
}
