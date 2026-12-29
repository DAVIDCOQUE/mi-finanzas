/** Paleta apagada de las primeras versiones y el color vivo que reemplaza a cada uno. */
const VIVID_COLORS: Readonly<Record<string, string>> = {
  '#2f855a': '#0a9a54',
  '#0987a0': '#0891b2',
  '#2b6cb0': '#2f6bff',
  '#4c51bf': '#5b5bf0',
  '#805ad5': '#9a45f0',
  '#b83280': '#dd2a86',
  '#c53030': '#e5303f',
  '#dd6b20': '#ea580c',
  '#b7791f': '#b37700',
  '#8b5e34': '#a8602a',
  '#718096': '#64748b',
  '#c05621': '#d9480f',
  '#2c5282': '#1f6fe0',
  '#6b46c1': '#8247f5',
  '#e53e3e': '#ee3b5b',
  '#276749': '#12904c',
  '#2c7a7b': '#0d9488',
  '#38a169': '#16a34a',
};

/** Equivalente vivo de un color guardado por una versión anterior; los demás no cambian. */
export function toVividColor(color: string): string {
  return VIVID_COLORS[color.toLowerCase()] ?? color;
}
