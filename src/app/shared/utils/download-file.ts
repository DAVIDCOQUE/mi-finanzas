/** Descarga un texto como archivo. */
export function downloadFile(name: string, content: string, type: string): void {
  const url = URL.createObjectURL(new Blob([content], { type }));
  const link = document.createElement('a');
  link.href = url;
  link.download = name;
  link.click();
  // La descarga lee la URL después del clic; revocarla al momento puede cancelarla.
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}
