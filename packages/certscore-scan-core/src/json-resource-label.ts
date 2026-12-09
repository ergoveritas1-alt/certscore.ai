/** Retain simple public filenames only. Paths, queries and opaque identifiers stay out of summaries. */
export function jsonResourceLabel(pathname: string): string[] {
  const name = pathname.split("/").at(-1) ?? "";
  return /^[a-z][a-z_-]{0,47}\.json$/i.test(name) ? [name] : [];
}
