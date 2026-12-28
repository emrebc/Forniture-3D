declare global {
  interface Window {
    formaAssets?: Record<string, string>;
  }
}
export const logo =
  window.formaAssets?.logo || import.meta.env.BASE_URL + "forma.svg";
export const photo = (k: string) =>
  window.formaAssets?.[k] || import.meta.env.BASE_URL + "models/" + k + ".webp";
