/** Lightweight helper kept apart from the engine so UI code can show SVGs without bundling Satori. */
export const svgDataUrl = (svg: string) =>
  `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
