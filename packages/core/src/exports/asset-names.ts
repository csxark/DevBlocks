/** One file per block, named by slug; repeated components get -2, -3… in order. Shared by the web export and the CLI. */
export function assetFileNames(slugs: string[]): string[] {
  const seen = new Map<string, number>();
  return slugs.map((slug) => {
    const n = (seen.get(slug) ?? 0) + 1;
    seen.set(slug, n);
    return n === 1 ? `${slug}.svg` : `${slug}-${n}.svg`;
  });
}
