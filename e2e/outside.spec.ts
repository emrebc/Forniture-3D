import { test, expect, type Page } from "@playwright/test";
import { blankRoom, createItem } from "../src/catalog";
import type { Project, Point } from "../src/types";

const button = (p: Page, name: string) =>
  p.getByRole("button", { name, exact: true });
const read = (p: Page) =>
  p.evaluate((): Project =>
    JSON.parse(
      localStorage.getItem(
        "forniture-3d.project." + localStorage.getItem("forniture-3d.active"),
      )!,
    ),
  );

async function open(p: Page, empty = false) {
  const room = blankRoom("Salon", 500, 400);
  if (!empty) room.items = [createItem("cabinet", 250, 200, { w: 80, d: 60 })];
  await p.goto("/");
  await button(p, "Proje aç").click();
  await p.locator("input[type=file]").setInputFiles({
    name: "park.forniture-3d.json",
    mimeType: "application/json",
    buffer: Buffer.from(JSON.stringify({ name: "Salon", rooms: [room] })),
  });
  await p.getByTestId("scene").waitFor();
  await p.locator(".modes button").first().click();
}
async function plan(p: Page, right = 500) {
  const box = (await p.getByTestId("scene").boundingBox())!;
  const small = box.width < 540;
  const scale = Math.min(
    (box.width - (small ? 78 : 134)) / (right + 26),
    (box.height - (small ? 174 : 238)) / 426,
  );
  return (x: number, y: number) => ({
    x: box.x + box.width / 2 + (x - right / 2) * scale,
    y: box.y + box.height / 2 + (y - 200) * scale,
  });
}
async function drag(p: Page, a: Point, b: Point) {
  await p.mouse.move(a.x, a.y);
  await p.mouse.down();
  await p.mouse.move(b.x, b.y, { steps: 5 });
  await p.mouse.up();
}

test("Plan dışındaki mobilya yeniden açılır, projede tek kopya kalır ve çalışma alanından ayrı tutulur", async ({
  page: p,
}, info) => {
  await open(p, true);
  await button(p, "Berjer").click();
  await p.locator(".product").first().click();
  await button(p, "Kenara al").click();
  await expect(button(p, "Odaya al")).toBeVisible();
  const parked = await read(p);
  expect(parked.rooms[0].items).toHaveLength(0);
  expect(parked.staged ?? []).toEqual([]);
  expect(parked.outside).toHaveLength(1);
  const original = parked.outside![0].item;
  await button(p, "Dışa aktar").click();
  const download = p.waitForEvent("download");
  await button(p, "Proje dosyası (.json)").click();
  const file = info.outputPath("park.json");
  await (await download).saveAs(file);
  await button(p, "Odaya al").click();
  await button(p, "Vazgeç").click();
  expect(await read(p)).toEqual(parked);
  await p.locator("input[type=file]").setInputFiles(file);
  await expect(button(p, "Eşya listesi")).toBeVisible();
  await button(p, "Eşya listesi").click();
  await expect(p.locator(".other-panel")).toContainText("Plan dışında · 1");
  await p.locator(".other-panel .room-row").click();
  await button(p, "Odaya al").click();
  await button(p, "Uygula").click();
  const placed = await read(p);
  expect(placed.outside).toEqual([]);
  expect(placed.rooms[0].items).toHaveLength(1);
  expect(placed.rooms[0].items[0].id).toBe(original.id);
  await button(p, "Geri al (⌘Z)").click();
  expect(await read(p)).toEqual(parked);
});

test("Sınırı kesen eşya kırmızı kalır, tamamen çıkınca bekler, zeminden doğrudan geri taşınabilir", async ({
  page: p,
}) => {
  await open(p);
  const before = await read(p);
  const at = await plan(p);
  await drag(p, at(250, 200), at(515, 200));
  await expect(button(p, "Uygula")).toBeDisabled();
  expect(await read(p)).toEqual(before);
  await drag(p, at(515, 200), at(580, 200));
  await expect(button(p, "Odaya al")).toBeVisible();
  const parked = await read(p);
  expect(parked.rooms[0].items).toHaveLength(0);
  const item = parked.outside![0].item;
  expect(item.id).toEqual(before.rooms[0].items[0].id);
  const next = await plan(p, 500 + item.x + 40);
  await drag(p, next(500 + item.x, 200), next(360, 200));
  await expect(button(p, "Kenara al")).toBeVisible();
  const final = await read(p);
  expect(final.rooms[0].items[0].x).toBeCloseTo(360, 0);
  expect(final.outside).toEqual([]);
  await button(p, "Geri al (⌘Z)").click();
  expect(await read(p)).toEqual(parked);
});

test("Duvara yaslanan yarım santimetre merkezli dolap duvar boyunca kayarken taşmaz", async ({
  page: p,
}) => {
  await open(p);
  const at = await plan(p);
  const c = at(250, 200);
  await p.mouse.click(c.x, c.y);
  for (const [name, n] of [
    ["Genişlik", "81"],
    ["Merkez X", "459.5"],
  ]) {
    const field = p.getByLabel(name, { exact: true });
    await field.fill(n);
    await field.press("Enter");
  }
  await drag(p, at(459.5, 200), at(459.5, 260));
  const moved = (await read(p)).rooms[0].items[0];
  expect(moved.x).toEqual(459.5);
  expect(moved.y).toBeCloseTo(260, 0);
  await expect(p.locator(".notice.warning")).toHaveCount(0);
});

test.describe("Dokunmatik", () => {
  test.use({
    hasTouch: true,
    isMobile: true,
    viewport: { width: 390, height: 844 },
  });
  test("Telefonda kenardan boyut değiştirme, plan dışında bekletme ve geri getirme", async ({
    page: p,
  }) => {
    await open(p);
    const at = await plan(p);
    const c = at(250, 200);
    await p.touchscreen.tap(c.x, c.y);
    await button(p, "Planda taşı").tap();
    const session = await p.context().newCDPSession(p);
    await session.send("Input.dispatchTouchEvent", {
      type: "touchStart",
      touchPoints: [at(290, 200)],
    });
    await session.send("Input.dispatchTouchEvent", {
      type: "touchMove",
      touchPoints: [at(335, 200)],
    });
    await session.send("Input.dispatchTouchEvent", {
      type: "touchEnd",
      touchPoints: [],
    });
    const resized = (await read(p)).rooms[0].items[0];
    expect(resized.w).toBeCloseTo(125, 0);
    expect(resized.x - resized.w / 2).toBeCloseTo(210);
    await p.touchscreen.tap(c.x, c.y);
    await button(p, "Kenara al").tap();
    const x = (await read(p)).outside![0].item.x;
    const next = await plan(p, 500 + x + resized.w / 2);
    const beside = next(500 + x, 200);
    await p.touchscreen.tap(beside.x, beside.y);
    await button(p, "Odaya al").tap();
    await button(p, "Uygula").tap();
    expect((await read(p)).rooms[0].items[0].id).toBe(resized.id);
  });
});

test("Katalogdan doğrudan plan dışına bırakılır ve Tüm ev görünümünde hedef oda seçilir", async ({
  page: p,
}) => {
  await open(p, true);
  const scene = p.getByTestId("scene");
  const c = (await scene.boundingBox())!;
  await button(p, "Berjer").click();
  await p
    .locator(".product")
    .first()
    .dragTo(scene, { targetPosition: { x: c.width - 44, y: c.height / 2 } });
  const parked = await read(p);
  expect(parked.outside).toHaveLength(1);
  expect(parked.rooms[0].items).toHaveLength(0);
  parked.rooms.push(blankRoom("Hobi", 360, 400, 500));
  await p.locator("input[type=file]").setInputFiles({
    name: "iki-oda.forniture-3d.json",
    mimeType: "application/json",
    buffer: Buffer.from(JSON.stringify(parked)),
  });
  await button(p, "Oda seç").click();
  await p
    .locator(".room-choice .popup button")
    .filter({ hasText: "Tüm ev" })
    .click();
  await button(p, "Eşya listesi").click();
  await p.locator(".other-panel .room-row").click();
  await p
    .getByRole("combobox", { name: "Odaya al" })
    .selectOption({ label: "Hobi" });
  await expect(p.locator(".chosen-item p")).toHaveText("Hobi");
  await button(p, "Uygula").click();
  const after = await read(p);
  expect(after.rooms[0].items).toHaveLength(0);
  expect(after.rooms[1].items[0].id).toBe(parked.outside![0].item.id);
  expect(after.outside).toEqual([]);
});
