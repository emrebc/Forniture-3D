import { expect, test, type Page } from "@playwright/test";
import type { Project } from "../src/types";

const active = (p: Page) =>
  p.evaluate((): Project =>
    JSON.parse(
      localStorage.getItem(
        "forniture-3d.project." + localStorage.getItem("forniture-3d.active"),
      )!,
    ),
  );
const btn = (p: Page, name: string) =>
  p.getByRole("button", { name, exact: true });
async function sample(p: Page) {
  await btn(p, "Proje aç").click();
  await btn(p, "Örnek evi aç").click();
  await p.getByTestId("scene").waitFor();
}
const enter = async (p: Page, label: string, value: string) => {
  const input = p.getByLabel(label, { exact: true }).first();
  await input.fill(value);
  await input.press("Enter");
};
test("Ölçü hatalarını engeller, projeyi saklar ve dışa aktarılan dosyayı geri açar", async ({
  page: p,
}, info) => {
  await p.goto("/");
  await btn(p, "Projeni oluştur").click();
  await btn(p, "Dikdörtgen").click();

  await enter(p, "Genişlik", "-75");
  await expect(p.getByLabel("Genişlik", { exact: true })).toHaveAttribute(
    "aria-invalid",
    "true",
  );
  await btn(p, "Projeyi oluştur").click();
  await expect(p.getByRole("dialog", { name: "Yeni proje" })).toBeVisible();
  await enter(p, "Genişlik", "520,5");
  for (let i = 0; i < 2; i++) {
    await btn(p, "Oda ekle").click();
    await btn(p, "Dikdörtgen").click();
  }
  await btn(p, "Projeyi oluştur").click();
  const before = await active(p);
  expect(before.rooms).toHaveLength(3);
  expect(before.rooms[0].points[1].x).toBe(520.5);
  await btn(p, "Mobilya").click();
  await p.getByLabel("Mobilya ara").fill("mutfak");
  await p.locator(".product").first().click();
  await enter(p, "Kapak sayısı", "3,5");
  await expect(btn(p, "Yerleştir")).toBeDisabled();
  await enter(p, "Kapak sayısı", "7");
  await enter(p, "Genişlik", "210");
  await btn(p, "Yerleştir").dblclick();
  await expect
    .poll(async () => (await active(p)).rooms[0].items.length)
    .toBe(1);
  const after = await active(p);
  expect(after.rooms[0].items[0]).toMatchObject({ doors: 7, w: 210 });
  await btn(p, "Geri al (⌘Z)").click();
  expect(await active(p)).toEqual(before);
  await btn(p, "Yinele (⇧⌘Z)").click();
  expect(await active(p)).toEqual(after);
  await btn(p, "Dışa aktar").click();
  const download = p.waitForEvent("download");
  await btn(p, "Proje dosyası (.json)").click();
  const file = info.outputPath("test.json");
  await (await download).saveAs(file);
  await btn(p, "Geri al (⌘Z)").click();
  await p.locator("input[type=file]").setInputFiles(file);
  await expect.poll(() => active(p)).toEqual(after);
  await p.reload();
  await btn(p, "Proje aç").click();
  await p.locator(".saved-list button").first().click();
  await p.getByTestId("scene").waitFor();
  expect(await active(p)).toEqual(after);
});
test("Katıya temas eden veya sınırı aşan kanepe kaydedilmez", async ({
  page: p,
}) => {
  await p.goto("/");
  await sample(p);
  const before = await active(p);
  await btn(p, "Eşya listesi").click();
  await p.locator(".room-row").filter({ hasText: "Üçlü kanepe" }).click();
  await enter(p, "Merkez Y", "165");
  await expect(btn(p, "Uygula")).toBeDisabled();
  await expect(p.locator(".error")).toContainText("temas");
  expect(await active(p)).toEqual(before);
  await enter(p, "Merkez X", "-10");
  await expect(p.locator(".error")).toContainText("sınır");
  await btn(p, "Vazgeç").click();
  expect(await active(p)).toEqual(before);
});
test("Taşan masanın kırmızı taslağı görünüm değişince korunur, vazgeçince son konumuna döner", async ({
  page: p,
}) => {
  await p.goto("/");
  await btn(p, "Projeni oluştur").click();
  await btn(p, "Dikdörtgen").click();
  await btn(p, "Projeyi oluştur").click();
  await btn(p, "Mobilya").click();
  await p.getByRole("button", { name: "Sehpa", exact: true }).click();
  await p
    .locator(".product")
    .filter({ hasText: /^Orta sehpa/ })
    .click();
  await btn(p, "Yerleştir").click();
  const c = (await p.getByTestId("scene").boundingBox())!;
  const x = c.x + c.width / 2,
    y = c.y + c.height / 2;
  await p.mouse.move(x, y);
  await p.mouse.down();
  await p.mouse.move(x + 60, y + 30, { steps: 6 });
  await p.mouse.up();
  const moved = await active(p);
  expect(moved.rooms[0].items[0].x).toBeGreaterThan(250);
  await p.mouse.down();
  const wall = Math.min((c.width - 134) / 526, (c.height - 238) / 426) * 250;
  await p.mouse.move(x - wall, y, { steps: 10 });
  await expect(p.locator(".notice.warning")).toBeVisible();
  await p.mouse.up();
  expect(await active(p)).toEqual(moved);
  await p.locator(".modes button").last().click();
  await btn(p, "Sağa döndür").click();
  await btn(p, "Tam üstten bak").click();
  await expect(btn(p, "Yerleşimi onayla")).toBeDisabled();
  await btn(p, "Vazgeç").click();
  await expect(p.locator(".notice.warning")).toHaveCount(0);
  expect(await active(p)).toEqual(moved);
});
test.describe("Dokunmatik ekran", () => {
  test.use({
    hasTouch: true,
    viewport: { width: 390, height: 844 },
    isMobile: true,
  });
  test("Özellikler açılırken ikinci bir dokunma oluşmaz ve taslak panel dışında korunur", async ({
    page: p,
  }) => {
    await p.goto("/");
    await sample(p);
    const prev = await active(p);
    await p.touchscreen.tap(219, 403);
    await expect(p.locator(".details")).toBeVisible();
    await expect(p.locator("input:focus")).toHaveCount(0);
    await p.touchscreen.tap(379, 300);
    expect(await active(p)).toEqual(prev);
    await btn(p, "Mobilya").tap();
    if (await p.locator(".details").isVisible()) await btn(p, "Geri").tap();
    if (!(await p.locator(".products").isVisible()))
      await btn(p, "Mobilya").tap();
    await btn(p, "Berjer").tap();
    await p.locator(".product").filter({ hasText: "Berjer" }).first().tap();
    const x = await p.getByLabel("Merkez X").inputValue();
    await p.touchscreen.tap(379, 300);
    await btn(p, "Ölçüleri düzenle").tap();
    await expect(p.getByLabel("Merkez X")).toHaveValue(x);
  });
});

test("Dolu bir odaya çift dokunulduğunda odanın içine girilir", async ({
  browser,
}) => {
  const p = await browser.newPage({
    hasTouch: true,
    isMobile: true,
    viewport: { width: 390, height: 844 },
  });
  try {
    await p.goto(test.info().project.use.baseURL!);
    await sample(p);
    await btn(p, "Oda seç").tap();
    await btn(p, "Tüm ev").tap();
    await p.locator(".modes button").first().tap();
    await expect(p.locator(".modes button").first()).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    await p.touchscreen.tap(276, 360);
    await expect(p.locator(".details")).toHaveCount(0);
    await p.touchscreen.tap(276, 360);
    await expect(btn(p, "Oda seç")).toContainText("Yatak odası");
  } finally {
    await p.close();
  }
});

test("Yüzeyler masaüstünde Eşya listesi düğmesinin altında, telefonda hemen sağında yer alır", async ({
  page: p,
}) => {
  await p.goto("/?plan=110&view=2d");
  const nav = p.getByRole("navigation");
  await expect(nav.getByRole("button")).toHaveText([
    "Odalar",
    "Mobilya",
    "Yapı",
    "Eşya listesi",
    "Yüzeyler",
    "Yardım",
  ]);
  for (const width of [1366, 1150, 830, 390, 320]) {
    await p.setViewportSize({ width, height: width === 320 ? 640 : 850 });
    const items = await btn(p, "Eşya listesi").boundingBox();
    const surfaces = await btn(p, "Yüzeyler").boundingBox();
    if (width <= 820) expect(surfaces!.x).toBeGreaterThan(items!.x);
    else expect(surfaces!.y).toBeGreaterThan(items!.y);
    await btn(p, "Eşya listesi").click();
    await expect(
      p.getByRole("heading", { name: "Eşya listesi" }),
    ).toBeVisible();
    const button = btn(p, "Eşya listesi");
    const label = await button.locator("span").boundingBox();
    expect(label!.width).toBeLessThanOrEqual(
      (await button.boundingBox())!.width,
    );
    await btn(p, "Yüzeyler").click();
    await expect(p.getByLabel("Yüzeylerin uygulanacağı alan")).toHaveValue("");
  }
});
