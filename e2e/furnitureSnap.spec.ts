import { test, expect, type Page } from "@playwright/test";
import { blankRoom, createItem } from "../src/catalog";
import type { Project } from "../src/types";
const button = (page: Page, name: string) =>
  page.getByRole("button", { name, exact: true });
const read = (page: Page) =>
  page.evaluate((): Project =>
    JSON.parse(
      localStorage.getItem(
        "forma.project." + localStorage.getItem("forma.active"),
      )!,
    ),
  );

async function openPair(p: Page, plan = true) {
  const room = blankRoom("Salon", 500, 400);
  room.items = [110, 250].map((x) =>
    createItem("cabinet", x, 200, { w: 80, d: 60 }),
  );
  await p.goto("/");
  await button(p, "Proje aç").click();
  await p
    .locator("input[type=file]")
    .setInputFiles({
      name: "dolaplar.forma.json",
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
