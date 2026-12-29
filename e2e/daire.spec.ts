import { test, expect, type Page } from "@playwright/test";
import type { Project } from "../src/types";
const btn = (p: Page, name: string) =>
  p.getByRole("button", { name, exact: true });
async function data(p: Page) {
  return p.evaluate((): Project =>
    JSON.parse(
      localStorage.getItem(
        "forniture-3d.project." + localStorage.getItem("forniture-3d.active"),
      )!,
    ),
  );
}
test("110 m² daireyi açar, iç duvarları değiştirir ve teslim edilen planı yeniden yükler", async ({
  page: p,
}, info) => {
  const errors: string[] = [];
  p.on("pageerror", (e) => errors.push(e.message));
  await p.goto("/?plan=110&view=3d");
  await expect(btn(p, "Oda seç")).toContainText("110 m²");
  const start = await data(p);
  await btn(p, "İç duvarları yükselt").click();
  await btn(p, "İç duvarları alçalt").click();
  await p.locator(".modes button").first().click();
  await btn(p, "Dışa aktar").click();
  const pending = p.waitForEvent("download");
  await btn(p, "Proje dosyası (.json)").click();
  const path = info.outputPath("Daire.forniture-3d.json");
  const download = await pending;
  expect(download.suggestedFilename()).toMatch(/\.forniture-3d\.json$/);
  await download.saveAs(path);
  await p.goto("/");
  await btn(p, "Proje aç").click();
  await p.locator("input[type=file]").setInputFiles(path);
  await expect(btn(p, "Oda seç")).toContainText("Tüm ev");
  await expect.poll(() => data(p)).toEqual(start);
  await p.goto("/?plan=110&view=2d");
  await expect(p.locator(".modes button").first()).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  expect(await data(p)).toEqual(start);
  expect(errors).toEqual([]);
});
test("3+1 örneği ayrı açılır, mutfakta zemin kaplaması değiştirilebilir", async ({
  page: p,
}) => {
  await p.goto("/");
  await btn(p, "Proje aç").click();
  await btn(p, "110 m² · 3+1 daire").click();
  await p.locator(".room-list button").filter({ hasText: "Mutfak" }).click();
  await btn(p, "Yüzeyler").click();
  await expect(btn(p, "Seramik")).toHaveAttribute("aria-pressed", "true");
  await btn(p, "Parke").click();
  await expect
    .poll(async () => (await data(p)).rooms[3].finish)
    .toBeUndefined();
  await btn(p, "Geri al (⌘Z)").click();
  await expect.poll(async () => (await data(p)).rooms[3].finish).toBe("tile");
});
