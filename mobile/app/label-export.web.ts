export async function exportLabels(
  html: string,
  fileName: string
): Promise<void> {
  const blob = new Blob([html], {
    type: "text/html;charset=utf-8",
  });

  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");

  const safeName = fileName
    .replace(/\.pdf$/i, "")
    .replace(/[^A-Za-z0-9_-]/g, "_");

  link.href = url;
  link.download = `${safeName}.html`;

  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);

  window.setTimeout(() => {
    URL.revokeObjectURL(url);
  }, 1000);
}
