import { test, expect } from "@playwright/test";

test("Oda çakışması engellenir ve elle çizilen girintili plan yeniden açılır", async ({
  page,
}) => {
  await page.goto("/");
  const button = (name: string) =>
    page.getByRole("button", { name, exact: true });
  await button("Proje aç").click();
  await button("Örnek evi aç").click();
  const dialog = page.getByRole("dialog", {
    name: /^(Odayı düzenle|Yeni oda)$/,
  });
  const fill = (name: string, s: string) =>
    dialog.getByLabel(name, { exact: true }).fill(s);
  const press = (name: string) =>
    dialog.getByRole("button", { name, exact: true }).click();
  await button("Oda seç").click();
  await button("Odayı düzenle").click();
  await fill("Genişlik", "700");
  await dialog.getByLabel("Genişlik", { exact: true }).blur();
  await expect(
    dialog.getByRole("button", { name: "Planı kaydet" }),
  ).toBeDisabled();
  await expect(dialog.getByRole("status")).toContainText("çakış");
  await press("Vazgeç");
  await button("Değişiklikleri at").click();
  await button("Oda seç").click();
  await button("Oda ekle").click();
  await fill("Oda adı", "Çalışma odası");
  await press("m");
  await press("Elle çiz");
  await fill("Duvar uzunluğu", "4,20");
  await press("Sağa duvar ekle");
  await fill("Duvar uzunluğu", "3,00");
  await press("Aşağı duvar ekle");
  await press("Odayı kapat");
  await press("Girinti veya çıkıntı ekle");
  await fill("A noktasından uzaklık", "1,20");
  await fill("Derinlik", "0,50");
  await fill("Genişlik", "1,00");
  await press("Uygula");
  await press("Planı kaydet");
  await expect(dialog).toBeHidden();
  await expect(button("Oda seç")).toContainText("Tüm ev");
  await page.reload();
  await button("Proje aç").click();
  await page.getByRole("button", { name: /Evim/ }).click();
  await button("Oda seç").click();
  await page.getByRole("button", { name: /Çalışma odası/ }).click();
  await expect(button("Oda seç")).toContainText("12,1 m²");
});
