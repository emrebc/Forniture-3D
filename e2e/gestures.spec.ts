import { expect, test, type Page } from "@playwright/test";
import { blankRoom } from "../src/catalog";
import type { Project } from "../src/types";

const button = (p: Page, name: string) =>
  p.getByRole("button", { name, exact: true });
const items = (p: Page) =>
  p.evaluate(() => {
    const project: Project = JSON.parse(
      localStorage.getItem(
        "forniture-3d.project." + localStorage.getItem("forniture-3d.active"),
      )!,
    );
    return project.rooms[0].items;
  });
async function openRoom(p: Page) {
  await p.goto("/");
  await button(p, "Proje aç").click();
  await p.locator("input[type=file]").setInputFiles({
    name: "oda.forniture-3d.json",
    mimeType: "application/json",
    buffer: Buffer.from(
      JSON.stringify({
        name: "Masa",
        rooms: [blankRoom("Salon", 500, 400)],
      }),
    ),
  });
  const scene = p.getByTestId("scene");
  await expect(scene).toBeVisible();
  const box = (await scene.boundingBox())!;
  return { scene, x: box.x + box.width / 2, y: box.y + box.height / 2 };
}

async function drag(p: Page, x: number, y: number, dx: number) {
  await p.mouse.move(x, y);
  await p.mouse.down();
  await p.mouse.move(x + dx, y, { steps: 3 });
  await p.mouse.up();
}

// Read the rendered overlay, including the dimension label, independently
// of the underlying WebGL image.
async function ink(p: Page) {
  return p.getByTestId("scene").evaluate((el: HTMLCanvasElement) => {
    const g = el.getContext("2d")!;
    const { data } = g.getImageData(0, 0, el.width, el.height);
    let green = 0,
      red = 0;
    for (let i = 0; i < data.length; i += 4) {
      if (data[i + 3] < 245) continue;
      if (data[i + 1] > data[i] + 60 && data[i + 1] > data[i + 2] + 20) green++;
      if (data[i] > data[i + 1] + 100 && data[i] > data[i + 2] + 100) red++;
    }
    return { green, red };
  });
}

test("3B’de masanın altındaki boşluk görünümü döndürür, tabla masayı taşır", async ({
  page: p,
}) => {
  const { scene, x, y } = await openRoom(p);
  await button(p, "Duvarları gizle").click();
  await p.getByLabel("Mobilya ara").fill("çalışma");
  const box = (await scene.boundingBox())!;
  const floor = y - 10;
  await p
    .locator(".product")
    .first()
    .dragTo(scene, {
      targetPosition: { x: x - box.x, y: floor - box.y },
    });
  await expect.poll(() => items(p)).toHaveLength(1);
  const top = floor - 76;
  await drag(p, x, top, 40);
  const moved = await items(p);
  expect(moved[0].x).toBeGreaterThan(250);
  expect((await ink(p)).green).toBeGreaterThan(100);

  const compass = p.locator(".compass svg");
  const angle = await compass.getAttribute("style");
  await drag(p, x + 40, floor, 55);
  await expect(compass).not.toHaveAttribute("style", angle!);
  expect(await items(p)).toEqual(moved);

  await button(p, "Ekrana sığdır (F)").click();
  await drag(p, x + 40, top, -40);
  expect((await items(p))[0].x).toBeLessThan(moved[0].x);
});

test("2B taslak bırakılınca boş zeminden kaydırma konumu değiştirmez", async ({
  page: p,
}) => {
  const { x, y } = await openRoom(p);
  await p.locator(".modes button").first().click();
  await p.getByRole("button", { name: "Sehpa", exact: true }).click();
  await p
    .locator(".product")
    .filter({ hasText: /^Orta sehpa/ })
    .click();
  expect((await ink(p)).green).toBeGreaterThan(100);
  await drag(p, x, y, 60);
  const field = p.getByLabel("Merkez X");
  await expect
    .poll(async () => Number(await field.inputValue()))
    .toBeGreaterThan(250);
  const dropped = await field.inputValue();
  expect(Number(dropped)).toBeGreaterThan(250);
  await p.mouse.click(x - 170, y);
  await drag(p, x - 170, y, -160);
  await expect(field).toHaveValue(dropped);
  expect(await items(p)).toHaveLength(0);
  await button(p, "Yerleşimi onayla").click();
  const placed = await items(p);
  expect(placed[0].x).toBe(Number(dropped));

  // The plan shifted 160 px left, so the symbol is now at +60 - 160.
  await p.mouse.move(x - 100, y);
  await p.mouse.down();
  await p.mouse.move(x - 70, y);
  expect((await ink(p)).green).toBeGreaterThan(100);
  // Cross the wall with the centre, leaving part of the table inside.
  await p.mouse.move(x + 175, y);
  await expect(p.locator(".notice.warning")).toBeVisible();
  const invalid = await ink(p);
  expect(invalid.green).toBe(0);
  expect(invalid.red).toBeGreaterThan(100);
  await p.mouse.up();
  expect(await items(p)).toEqual(placed);
  expect((await ink(p)).red).toBeGreaterThan(100);
  await expect(button(p, "Yerleşimi onayla")).toBeDisabled();
  await p.keyboard.press("Enter");
  expect(await items(p)).toEqual(placed);
  // The centre is now outside the room. Grab it again without leaving the draft.
  await drag(p, x + 175, y, -220);
  expect((await ink(p)).green).toBeGreaterThan(100);
  await expect(button(p, "Yerleşimi onayla")).toBeEnabled();
  expect(await items(p)).toEqual(placed);
  await button(p, "Yerleşimi onayla").click();
  expect((await items(p))[0].x).toBeGreaterThan(placed[0].x);
  await button(p, "Geri al (⌘Z)").click();
  expect(await items(p)).toEqual(placed);
});

test("İptal edilen veya yakalamayı kaybeden sürükleme kaydedilmez", async ({
  page: p,
}) => {
  const { x, y, scene } = await openRoom(p);
  await p.locator(".modes button").first().click();
  await p.getByRole("button", { name: "Sehpa", exact: true }).click();
  await p
    .locator(".product")
    .filter({ hasText: /^Orta sehpa/ })
    .click();
  await button(p, "Yerleştir").click();
  const placed = await items(p);
  for (const cancel of ["pointercancel", "lostpointercapture", "blur"]) {
    await p.mouse.move(x, y);
    await p.mouse.down();
    await p.mouse.move(x + 35, y);
    if (cancel === "blur")
      await p.evaluate(() => window.dispatchEvent(new Event("blur")));
    else if (cancel === "lostpointercapture")
      await scene.evaluate((el) => el.releasePointerCapture(1));
    else await scene.dispatchEvent("pointercancel", { pointerId: 1 });
    await p.mouse.move(x + 60, y);
    await p.mouse.up();
    expect(await items(p)).toEqual(placed);
  }
  await drag(p, x, y, 40);
  expect((await items(p))[0].x).toBeGreaterThan(placed[0].x);
});

test.describe("Dokunmatik yerleşim", () => {
  test.use({
    isMobile: true,
    hasTouch: true,
    viewport: { width: 390, height: 844 },
  });
  test("3B taslağı bıraktıktan sonra görünümü döndürmek mobil onayı bekleyen eşyayı taşımaz", async ({
    page: p,
  }) => {
    const { x, y } = await openRoom(p);
    await button(p, "Duvarları gizle").tap();
    await button(p, "Mobilya").tap();
    await p.getByLabel("Mobilya ara").fill("çalışma");
    await p.locator(".product").first().tap();
    await button(p, "Planda taşı").tap();
    const session = await p.context().newCDPSession(p);
    async function swipe(x: number, y: number) {
      await session.send("Input.dispatchTouchEvent", {
        type: "touchStart",
        touchPoints: [{ x, y }],
      });
      await session.send("Input.dispatchTouchEvent", {
        type: "touchMove",
        touchPoints: [{ x: x + 40, y }],
      });
      await session.send("Input.dispatchTouchEvent", {
        type: "touchEnd",
        touchPoints: [],
      });
    }
    await swipe(x, y - 40);
    const field = p.getByLabel("Merkez X");
    await expect(field).not.toHaveValue("250");
    const dropped = Number(await field.inputValue());
    expect(dropped).toBeGreaterThan(250);
    const compass = p.locator(".compass svg");
    const angle = await compass.getAttribute("style");
    await p.touchscreen.tap(x - 30, y);
    await swipe(x + 40, y - 10);
    await expect(compass).not.toHaveAttribute("style", angle!);
    expect(await items(p)).toHaveLength(0);
    await button(p, "Yerleşimi onayla").tap();
    expect((await items(p))[0].x).toBe(dropped);
  });
});
