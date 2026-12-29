declare global {
  interface Window {
    forniture3DAssets?: Record<string, string>;
  }
}
export const logo =
  window.forniture3DAssets?.logo ||
  import.meta.env.BASE_URL + "forniture-3d.svg";
export const photo = (k: string) =>
  window.forniture3DAssets?.[k] ||
  import.meta.env.BASE_URL + "models/" + k + ".webp";
