import * as Print from "expo-print";
import * as FileSystem from "expo-file-system/legacy";

export async function exportLabels(
  html: string,
  fileName: string
): Promise<void> {
  const pdf = await Print.printToFileAsync({
    html,
    base64: true,
  });

  if (!pdf.base64) {
    throw new Error("Unable to generate the PDF file.");
  }

  const permissions =
    await FileSystem.StorageAccessFramework.requestDirectoryPermissionsAsync();

  if (!permissions.granted) {
    throw new Error("Folder selection was cancelled.");
  }

  const safeName = fileName.replace(/\.pdf$/i, "");

  const savedUri =
    await FileSystem.StorageAccessFramework.createFileAsync(
      permissions.directoryUri,
      `${safeName}_${Date.now()}.pdf`,
      "application/pdf"
    );

  await FileSystem.writeAsStringAsync(savedUri, pdf.base64, {
    encoding: FileSystem.EncodingType.Base64,
  });
}
