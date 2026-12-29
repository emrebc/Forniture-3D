import { test, expect, type Page } from "@playwright/test";
import { blankRoom, createItem } from "../src/catalog";
import type { Project } from "../src/types";
const button = (page: Page, name: string) =>
  page.getByRole("button", { name, exact: true });
const read = (page: Page) =>
  page.evaluate((): Project =>
    JSON.parse(
      localStorage.getItem(
        "forniture-3d.project." + localStorage.getItem("forniture-3d.active"),
      )!,
    ),
  );

async function openPair(p: Page, plan = true, close = false) {
  const room = blankRoom("Salon", 500, 400);
  room.items = [close ? 169 : 110, 250].map((x) =>
    createItem("cabinet", x, 200, { w: 80, d: 60 }),
  );
  await p.goto("/");
  await button(p, "Proje aç").click();
  await p.locator("input[type=file]").setInputFiles({
    name: "dolaplar.forniture-3d.json",
    mimeType: "application/json",
    buffer: Buffer.from(JSON.stringify({ name: "Dolaplar", rooms: [room] })),
  });
  await p.getByTestId("scene").waitFor();
  if (plan) await p.locator(".modes button").first().click();
  else await button(p, "Duvarları gizle").click();
  const c = (await p.getByTestId("scene").boundingBox())!;
  const az = plan ? 0 : (34 * Math.PI) / 180;
  const tilt = plan ? Math.PI / 2 : (35 * Math.PI) / 180;
  const width = 500 * Math.cos(az) + 400 * Math.sin(az);
  const depth = (500 * Math.sin(az) + 400 * Math.cos(az)) * Math.sin(tilt);
  const scale = Math.min(
    (c.width - (c.width < 540 ? 78 : 134)) / (width + 26),
    (c.height - (c.width < 540 ? 174 : plan ? 238 : 201)) / (depth + 26),
  );
  const x = c.x + c.width / 2,
    y = c.y + c.height / 2 - (plan ? 0 : 10 + 110 * scale * Math.cos(tilt));
  const to = (dx: number, dy: number) => ({
    x: x + (dx * Math.cos(az) - dy * Math.sin(az)) * scale,
    y: y + (dx * Math.sin(az) + dy * Math.cos(az)) * scale * Math.sin(tilt),
  });
  return { x, y, to };
}

for (const plan of [true, false]) {
  test(
    (plan ? "2B" : "Eğik 3B") +
      " köşe dışından döndürme merkezi ve kamerayı korur, tek adımda geri alınır",
    async ({ page: p }) => {
      const { x, y, to } = await openPair(p, plan);
      const original = await read(p);
      const scene = p.getByTestId("scene");
      const compass = p.locator(".compass svg");
      const az = !plan && (await compass.getAttribute("style"));
      await p.mouse.click(x, y);
      const corner = to(40, -30),
        start = to(52, -39),
        end = to(39, 52);
      await p.mouse.move(corner.x, corner.y);
      await expect(scene).toHaveCSS("cursor", /-resize$/);
      await expect(p.locator(".turn-hint")).toBeVisible();
      await p.mouse.move(start.x, start.y);
      await expect(scene).toHaveCSS("cursor", /svg\+xml/);
      await expect(p.locator(".turn-tip")).toBeVisible();
      await p.mouse.down();
      await p.mouse.move(end.x, end.y, { steps: 5 });
      await expect(p.getByLabel("Dönüş", { exact: true })).toHaveValue("90");
      expect(await read(p)).toEqual(original);
      await p.mouse.up();
      await p.mouse.move(x + 120, y - 60);
      await expect(p.locator(".turn-tip")).toBeHidden();
      const rotated = await read(p);
      expect(rotated.rooms[0].items[1]).toEqual({
        ...original.rooms[0].items[1],
        angle: 90,
      });
      if (az) await expect(compass).toHaveAttribute("style", az);
      await button(p, "Geri al (⌘Z)").click();
      expect(await read(p)).toEqual(original);
    },
  );
}
test("İmleç sabitken eşya silinirse dönüş ipucu kaybolur", async ({
  page: p,
}) => {
  const { x, y, to } = await openPair(p);
  await p.mouse.click(x, y);
  const start = to(50, 40);
  await p.mouse.move(start.x, start.y);
  await expect(p.locator(".turn-tip")).toBeVisible();
  await p.mouse.down();
  await p.keyboard.press("Escape");
  await p.mouse.up();
  await expect(p.getByLabel("Dönüş", { exact: true })).toHaveValue("0");
  await p.mouse.move(start.x + 1, start.y);
  await expect(p.locator(".turn-tip")).toBeVisible();
  await p.keyboard.press("Delete");
  await expect(p.locator(".turn-tip")).toBeHidden();
  await expect(p.getByTestId("scene")).not.toHaveCSS("cursor", /svg\+xml/);
});
test("Dört köşenin dışı döndürür, Shift anında hizalar, Esc ve kilit kaydı korur", async ({
  page: p,
}) => {
  const { x, y, to } = await openPair(p);
  const original = await read(p);
  const scene = p.getByTestId("scene");
  await p.mouse.click(x, y);
  for (const sx of [-1, 1])
    for (const sy of [-1, 1]) {
      const pt = to(50 * sx, 40 * sy);
      await p.mouse.move(pt.x, pt.y);
      await expect(scene).toHaveCSS("cursor", /svg\+xml/);
    }
  await p.mouse.down();
  const end = to(24, 60);
  await p.mouse.move(end.x, end.y, { steps: 3 });
  const angle = p.getByLabel("Dönüş", { exact: true });
  const free = Number(await angle.inputValue());
  expect(free).toBeGreaterThan(28);
  expect(free).toBeLessThan(30);
  await p.keyboard.down("Shift");
  await expect(angle).toHaveValue("30");
  await p.keyboard.up("Shift");
  await expect(angle).toHaveValue(String(free));
  await p.keyboard.press("Escape");
  await p.mouse.up();
  expect(await read(p)).toEqual(original);
  await expect(angle).toHaveValue("0");
  await button(p, "Kilitle").click();
  const start = to(50, 40);
  await p.mouse.move(start.x, start.y);
  await expect(scene).not.toHaveCSS("cursor", /svg\+xml/);
});
test("Dönüşte çakışma kırmızı taslak kalır, ikinci dönüş düzeltir, merkez mıknatısa kaymaz", async ({
  page: p,
}) => {
  const { x, y, to } = await openPair(p, true, true);
  const original = await read(p);
  await p.mouse.click(x, y);
  const start = to(50, 40),
    end = to(10, 59);
  await p.mouse.move(start.x, start.y);
  await p.mouse.down();
  await p.mouse.move(end.x, end.y, { steps: 3 });
  await p.mouse.up();
  await expect(p.locator(".notice.warning")).toContainText("temas");
  await expect(button(p, "Yerleşimi onayla")).toBeDisabled();
  expect(await read(p)).toEqual(original);
  const a =
    (Number(await p.getByLabel("Dönüş", { exact: true }).inputValue()) *
      Math.PI) /
    180;
  const again = to(
    50 * Math.cos(a) - 40 * Math.sin(a),
    50 * Math.sin(a) + 40 * Math.cos(a),
  );
  await p.mouse.move(again.x, again.y);
  await expect(p.getByTestId("scene")).toHaveCSS("cursor", /svg\+xml/);
  await p.mouse.down();
  const clear = to(-40, 50);
  await p.mouse.move(clear.x, clear.y, { steps: 4 });
  await p.mouse.up();
  await expect(button(p, "Yerleşimi onayla")).toBeEnabled();
  expect(await read(p)).toEqual(original);
  await button(p, "Yerleşimi onayla").click();
  expect((await read(p)).rooms[0].items[1]).toEqual({
    ...original.rooms[0].items[1],
    angle: 90,
  });
});

for (const plan of [true, false]) {
  test(
    (plan ? "2B" : "Eğik 3B") +
      " sürüklemesinde uçlar önizlemeyle aynı yerde tutturulur",
    async ({ page: p }) => {
      const { x, y, to } = await openPair(p, plan);
      const before = await read(p);
      const dest = to(-57, 3);
      await p.mouse.move(x, y);
      await p.mouse.down();
      await p.mouse.move(dest.x, dest.y, { steps: 5 });
      await expect(p.locator(".snap-notice")).toContainText("Uçlar hizalı");
      expect(await read(p)).toEqual(before);
      await p.mouse.up();
      await expect(p.locator(".snap-notice")).toHaveCount(0);
      expect((await read(p)).rooms[0].items[1]).toMatchObject({
        x: 190.1,
        y: 200,
      });
      await button(p, "Geri al (⌘Z)").click();
      expect(await read(p)).toEqual(before);
    },
  );
}
test("Alt ve mıknatıs düğmesi serbest taşır, derin çakışma engellenir", async ({
  page: p,
}) => {
  const { x, y, to } = await openPair(p);
  const before = await read(p);
  const target = to(-57, 3);
  const snap = p.locator(".snap-notice");
  const toggle = button(p, "Eşyaları birbirine tuttur");
  await p.mouse.move(x, y);
  await p.mouse.down();
  await p.mouse.move(target.x, target.y);
  await expect(snap).toBeVisible();
  await p.keyboard.down("Alt");
  await expect(snap).toHaveCount(0);
  await p.mouse.up();
  await p.keyboard.up("Alt");
  const moved = await read(p);
  expect(moved.rooms[0].items[1].x).toBeGreaterThan(191);
  await button(p, "Geri al (⌘Z)").click();
  await toggle.click();
  await p.mouse.move(x, y);
  await p.mouse.down();
  await p.mouse.move(target.x, target.y);
  await expect(snap).toHaveCount(0);
  await p.mouse.up();
  expect(await read(p)).toEqual(moved);
  await button(p, "Geri al (⌘Z)").click();
  await toggle.click();
  await p.mouse.move(x, y);
  await p.mouse.down();
  const blocked = to(-115, 0);
  await p.mouse.move(blocked.x, blocked.y);
  await expect(p.locator(".notice.warning")).toContainText("temas");
  await p.mouse.up();
  expect(await read(p)).toEqual(before);
});
test.describe("Telefonda tutturma", () => {
  test.use({
    isMobile: true,
    hasTouch: true,
    viewport: { width: 390, height: 844 },
  });
  test("parmakla taşınan dolap aynı uçtan hizalanır", async ({ page: p }) => {
    const { x, y, to } = await openPair(p);
    const dest = to(-57, 3);
    const session = await p.context().newCDPSession(p);
    await session.send("Input.dispatchTouchEvent", {
      type: "touchStart",
      touchPoints: [{ x, y }],
    });
    await session.send("Input.dispatchTouchEvent", {
      type: "touchMove",
      touchPoints: [dest],
    });
    await expect(p.locator(".snap-notice")).toBeVisible();
    await session.send("Input.dispatchTouchEvent", {
      type: "touchEnd",
      touchPoints: [],
    });
    expect((await read(p)).rooms[0].items[1]).toMatchObject({
      x: 190.1,
      y: 200,
    });
  });
});

for (const plan of [true, false]) {
  test(
    (plan ? "2B" : "Eğik 3B") +
      " kenarından uzatılan dolabın karşı kenarı sabit kalır, komşuya 1 mm kala tutunur",
    async ({ page: p }) => {
      const { x, y, to } = await openPair(p, plan);
      const before = await read(p);
      await p.mouse.click(x, y);
      const start = to(-40, 0),
        end = to(-97, 0);
      await p.mouse.move(start.x, start.y);
      await expect(p.getByTestId("scene")).toHaveCSS("cursor", /-resize$/);
      await p.mouse.down();
      await p.mouse.move(end.x, end.y, { steps: 5 });
      await expect(p.locator(".snap-notice")).toContainText("1 mm");
      expect(await read(p)).toEqual(before);
      await p.mouse.up();
      const resized = (await read(p)).rooms[0].items[1];
      expect(resized.w).toBeCloseTo(139.9);
      expect(resized.x + resized.w / 2).toBeCloseTo(290);
      expect(resized.d).toBe(60);
      await expect(p.getByLabel("Genişlik", { exact: true })).toHaveValue(
        "139.9",
      );
      await button(p, "Geri al (⌘Z)").click();
      expect(await read(p)).toEqual(before);
    },
  );
  test(
    (plan ? "2B" : "Eğik 3B") +
      " üst üste gelen dolaplar tekrar ayrılır, onaysız kaydedilmez",
    async ({ page: p }) => {
      const { x, y, to } = await openPair(p, plan);
      const before = await read(p);
      const collision = to(-140, 0);
      await p.mouse.move(x, y);
      await p.mouse.down();
      await p.mouse.move(collision.x, collision.y, { steps: 5 });
      await p.mouse.up();
      await expect(p.locator(".notice.warning")).toContainText("temas");
      await expect(button(p, "Uygula")).toBeDisabled();
      await expect(button(p, "Yerleşimi onayla")).toBeDisabled();
      expect(await read(p)).toEqual(before);
      const dest = to(-57, 2);
      await p.mouse.move(collision.x, collision.y);
      await p.mouse.down();
      await p.mouse.move(dest.x, dest.y, { steps: 4 });
      await expect(p.locator(".snap-notice")).toBeVisible();
      await p.mouse.up();
      await expect(button(p, "Uygula")).toBeEnabled();
      expect(await read(p)).toEqual(before);
      await button(p, "Uygula").click();
      const items = (await read(p)).rooms[0].items;
      expect(items[0]).toEqual(before.rooms[0].items[0]);
      expect(items[1]).toMatchObject({ x: 190.1, y: 200 });
    },
  );
}

test("Köşeden iki ölçü değişir, çakışan taslak da köşeden düzeltilebilir", async ({
  page: p,
}) => {
  const { x, y, to } = await openPair(p);
  const before = await read(p);
  await p.mouse.click(x, y);
  const start = to(-40, 30);
  const blocked = to(-135, 50);
  const dest = to(-65, 70);
  await p.mouse.move(start.x, start.y);
  await expect(p.getByTestId("scene")).toHaveCSS("cursor", "nesw-resize");
  await p.mouse.down();
  await p.mouse.move(blocked.x, blocked.y, { steps: 5 });
  await p.mouse.up();
  await expect(button(p, "Uygula")).toBeDisabled();
  expect(await read(p)).toEqual(before);
  await p.mouse.down();
  await p.mouse.move(dest.x, dest.y, { steps: 5 });
  await p.mouse.up();
  await expect(button(p, "Uygula")).toBeEnabled();
  expect(await read(p)).toEqual(before);
  await button(p, "Uygula").click();
  const i = (await read(p)).rooms[0].items[1];
  expect(Math.abs(i.w - 105)).toBeLessThan(1);
  expect(Math.abs(i.d - 100)).toBeLessThan(1);
  expect(i.x + i.w / 2).toBeCloseTo(290);
  expect(i.y - i.d / 2).toBeCloseTo(170);
});
