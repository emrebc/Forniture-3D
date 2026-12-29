import { test, expect, type Page } from "@playwright/test";
import { blankRoom, createItem } from "../src/catalog";
import type { Project } from "../src/types";

const button = (p: Page, name: string) =>
  p.getByRole("button", { name, exact: true });
const field = (p: Page, name: string) => p.getByLabel(name, { exact: true });
const read = (p: Page) =>
  p.evaluate((): Project =>
    JSON.parse(
      localStorage.getItem(
        "forniture-3d.project." + localStorage.getItem("forniture-3d.active"),
      )!,
    ),
  );

async function fresh(p: Page) {
  await p.goto("/");
  await button(p, "Projeni oluştur").click();
}
async function withDoor(p: Page) {
  await fresh(p);
  for (const n of ["Dikdörtgen", "Kapı ekle", "Kapıyı yerleştir"])
    await button(p, n).click();
}

test("Çizgi silme yalnız geometriden eksiltir, geri al ve yinele yön tuşlarıyla oluşturulan çizimde de çalışır", async ({
  page: p,
}) => {
  await fresh(p);
  const walls = p.locator(".re-edge");
  for (const n of ["Sağa", "Aşağı", "Sağa"])
    await button(p, n + " duvar ekle").click();
  await expect(walls).toHaveCount(3);
  const height = field(p, "Tavan yüksekliği");
  await height.fill("285");
  await height.press("Enter");
  await button(p, "Son çizgiyi sil").click();
  await expect(walls).toHaveCount(2);
  await expect(height).toHaveValue("285");
  await button(p, "Geri al").click();
  await expect(walls).toHaveCount(3);
  await button(p, "Yinele").click();
  await expect(walls).toHaveCount(2);
  await p.keyboard.press("Delete");
  await expect(walls).toHaveCount(1);
  await p.keyboard.press("Backspace");
  await expect(walls).toHaveCount(0);
  await button(p, "İlk noktayı sil").click();
  await expect(p.locator(".re-point")).toHaveCount(0);
  await p.keyboard.press("Backspace");
  await expect(height).toHaveValue("285");
});

test("Serbest çizimde önceden çizilen çizgi seçilir, silinir ve plan düzeltilebilir", async ({
  page: p,
}) => {
  await fresh(p);
  const canvas = p.locator(".re-draw");
  const rect = (await canvas.boundingBox())!;
  for (const [x, y] of [
    [0.18, 0.22],
    [0.49, 0.22],
    [0.49, 0.44],
    [0.72, 0.44],
    [0.72, 0.74],
  ]) {
    await p.mouse.click(rect.x + x * rect.width, rect.y + y * rect.height);
  }
  const walls = p.locator(".re-edge");
  await expect(walls).toHaveCount(4);
  await walls.nth(1).click({ force: true });
  await expect(walls.nth(1)).toHaveAttribute("data-active", "true");
  await button(p, "Seçili çizgiyi sil").click();
  await expect(walls).toHaveCount(3);
  await p.keyboard.press("Control+z");
  await expect(walls).toHaveCount(4);
  await button(p, "Odayı kapat").click();
  await expect(canvas).toHaveAttribute("data-open", "false");
  const n = await walls.count();
  await walls.nth(1).click({ force: true });
  await button(p, "Duvarı sil").click();
  await expect(walls).toHaveCount(n - 1);
  await expect(canvas).toHaveAttribute("data-open", "true");
  await button(p, "Odayı kapat").click();
  await expect(walls).toHaveCount(n);
  await button(p, "Projeyi oluştur").click();
  expect((await read(p)).rooms[0].points).toHaveLength(n);
});

test("Kapının yayını sürükle, ölçü ve tip değiştir, yeniden aç, sil ve geri al", async ({
  page: p,
}) => {
  await withDoor(p);
  const swing = p.locator(".re-door[data-status=stored]");
  const box = (await swing.boundingBox())!;
  const right = await p.locator(".re-stroke").nth(1).boundingBox();
  await p.mouse.move(box.x + box.width * 0.4, box.y + box.height * 0.53);
  await p.mouse.down();
  await p.mouse.move(right!.x, right!.y + right!.height * 0.6, { steps: 6 });
  await p.mouse.up();
  await expect(field(p, "Seçili duvar")).toHaveValue("1");
  await field(p, "Genişlik").fill("105");
  await field(p, "Kapı tipi").selectOption("balcony");
  await button(p, "Kapıyı güncelle").click();
  await button(p, "Projeyi oluştur").click();
  const before = await read(p);
  const door = before.rooms[0].items[0];
  expect(door).toMatchObject({ kind: "balcony", w: 105, angle: 90 });
  await button(p, "Odayı düzenle").click();
  await field(p, "Kapıyı düzenle").selectOption({ index: 1 });
  await expect(field(p, "Genişlik")).toHaveValue("105");
  await field(p, "Kapı tipi").selectOption("door");
  await button(p, "Kapıyı güncelle").click();
  await swing.click();
  await button(p, "Kapıyı sil").click();
  await expect(swing).toHaveCount(0);
  await button(p, "Geri al").click();
  await expect(swing).toHaveCount(1);
  await button(p, "Odayı kaydet").click();
  expect((await read(p)).rooms[0].items[0]).toMatchObject({
    id: door.id,
    kind: "door",
    w: 105,
    angle: 90,
  });
  await button(p, "Odayı düzenle").click();
  await swing.click();
  await p.keyboard.press("Delete");
  await button(p, "Odayı kaydet").click();
  expect((await read(p)).rooms[0].items).toEqual([]);
});

test("Komşu kapısını düzenlerken açık çizimin köşeleri kaybolmaz", async ({
  page: p,
}) => {
  await withDoor(p);
  await button(p, "Oda ekle").click();
  await button(p, "Sağa duvar ekle").click();
  const before = await p.locator(".re-point").count();
  await field(p, "Kapıyı düzenle").selectOption({ index: 1 });
  await field(p, "Genişlik").fill("98");
  await button(p, "Kapıyı güncelle").click();
  await expect(p.locator(".re-point")).toHaveCount(before);
  await button(p, "Aşağı duvar ekle").click();
  await button(p, "Odayı kapat").click();
  await p.locator(".re-door[data-status=neighbor]").click();
  await expect(field(p, "Genişlik")).toHaveValue("98");
  await button(p, "Kapıyı sil").click();
  await button(p, "Projeyi oluştur").click();
  const project = await read(p);
  expect(project.rooms).toHaveLength(2);
  expect(project.rooms[0].items).toHaveLength(0);
});

test("Kapısı çakışan odada diğer doğrulama hataları kapıyı seçip silmeyi engellemez", async ({
  page: p,
}) => {
  const r = blankRoom();
  r.items = [
    createItem("door", 200, 5, { w: 90 }),
    createItem("cabinet", 200, 170, { w: 60, d: 60, h: 120 }),
  ];
  await p.goto("/");
  await button(p, "Proje aç").click();
  await p.locator("input[type=file]").setInputFiles({
    name: "duvar.forniture-3d.json",
    mimeType: "application/json",
    buffer: Buffer.from(JSON.stringify({ name: "Duvar", rooms: [r] })),
  });
  await button(p, "Oda seç").click();
  await button(p, "Odayı düzenle").click();
  await field(p, "Tavan yüksekliği").fill("190");
  await field(p, "Tavan yüksekliği").press("Enter");
  await expect(button(p, "Odayı kaydet")).toBeDisabled();
  await p.locator(".re-door[data-status=invalid]").click();
  await expect(button(p, "Kapıyı güncelle")).toBeDisabled();
  await button(p, "Kapıyı sil").click();
  await button(p, "Odayı kaydet").click();
  expect((await read(p)).rooms[0].items.map((i) => i.kind)).toEqual([
    "cabinet",
  ]);
});

test.describe("Telefon", () => {
  test.use({
    hasTouch: true,
    isMobile: true,
    viewport: { width: 320, height: 640 },
  });
  test("Dar ekranda çöp kutusundan çizgi, kapı yayına dokunarak kapı silinir", async ({
    page: p,
  }) => {
    await fresh(p);
    await button(p, "Sağa duvar ekle").tap();
    await button(p, "Son çizgiyi sil").tap();
    await expect(p.locator(".re-edge")).toHaveCount(0);
    for (const name of ["Dikdörtgen", "Kapı ekle", "Kapıyı yerleştir"])
      await button(p, name).tap();
    await p.locator(".re-door[data-status=stored]").tap();
    await button(p, "Kapıyı sil").tap();
    await expect(p.locator(".re-door")).toHaveCount(0);
    expect(
      await p
        .locator(".re-workspace")
        .evaluate((el) => el.scrollWidth - el.clientWidth),
    ).toBeLessThanOrEqual(1);
  });
});

test("U çiziminde orta duvar yenilenince sonraki çizginin yönü ve uzunluğu korunur", async ({
  page: p,
}) => {
  await fresh(p);
  for (const name of ["Sağa", "Aşağı", "Sola"])
    await button(p, name + " duvar ekle").click();
  const edges = p.locator(".re-edge");
  await edges.nth(1).click({ force: true });
  await button(p, "Seçili çizgiyi sil").click();
  await expect(p.locator(".re-continuation")).toBeVisible();
  await expect(button(p, "Odayı kapat")).toBeDisabled();
  await button(p, "Devamını sil").click();
  await expect(p.locator(".re-continuation")).toHaveCount(0);
  await button(p, "Geri al").click();
  await field(p, "Duvar uzunluğu").fill("240");
  await field(p, "Duvar uzunluğu").press("Enter");
  await button(p, "Aşağı duvar ekle").click();
  await expect(edges).toHaveCount(3);
  await button(p, "Odayı kapat").click();
  await button(p, "Projeyi oluştur").click();
  expect((await read(p)).rooms[0].points).toEqual([
    { x: 0, y: 0 },
    { x: 300, y: 0 },
    { x: 300, y: 240 },
    { x: 0, y: 240 },
  ]);
});

test("Oda ekle ekranında komşu kapısı boş oda yaratmadan kaldırılabilir", async ({
  page: p,
}) => {
  await withDoor(p);
  await button(p, "Projeyi oluştur").click();
  await button(p, "Oda ekle").click();
  const save = button(p, "Planı kaydet");
  await expect(save).toBeDisabled();
  await p.locator(".re-door[data-status=neighbor]").click();
  await button(p, "Kapıyı sil").click();
  await expect(save).toBeEnabled();
  await button(p, "Geri al").click();
  await expect(save).toBeDisabled();
  await button(p, "Yinele").click();
  await save.click();
  const saved = await read(p);
  expect(saved.rooms).toHaveLength(1);
  expect(saved.rooms[0].items).toHaveLength(0);
});

test("Duvarı açılmış bir odadaki kapı, açık çizim kaybolmadan silinir", async ({
  page: p,
}) => {
  await withDoor(p);
  await button(p, "Duvarı sil").click();
  const lines = p.locator(".re-edge");
  await expect(lines).toHaveCount(3);
  await p.locator(".re-door").click();
  await button(p, "Kapıyı sil").click();
  await expect(lines).toHaveCount(3);
  await button(p, "Odayı kapat").click();
  await button(p, "Projeyi oluştur").click();
  expect((await read(p)).rooms[0].items).toHaveLength(0);
});
