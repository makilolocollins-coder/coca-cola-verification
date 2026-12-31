import * as FileSystem from "expo-file-system/legacy";

export async function exportPinsCsv(
  csv: string,
  fileName: string
): Promise<void> {
  const permissions =
    await FileSystem.StorageAccessFramework.requestDirectoryPermissionsAsync();

  if (!permissions.granted) {
    throw new Error("Folder selection was cancelled.");
  }

  const fileUri =
    await FileSystem.StorageAccessFramework.createFileAsync(
      permissions.directoryUri,
      fileName,
      "text/csv"
    );

  await FileSystem.writeAsStringAsync(fileUri, csv, {
    encoding: FileSystem.EncodingType.UTF8,
  });
}
