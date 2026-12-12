export function isIncomingShareLink(path: string): boolean {
  try {
    const url = new URL(path);
    return url.protocol === "gestiaph:" && url.host === "expo-sharing";
  } catch {
    return false;
  }
}
