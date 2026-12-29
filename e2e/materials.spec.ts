import { test, expect, type Page } from "@playwright/test";
import type { Project } from "../src/types";
const btn = (p: Page, name: string) =>
  p.getByRole("button", { name, exact: true });
const data = (p: Page) =>
  p.evaluate((): Project =>
    JSON.parse(
      localStorage.getItem(
        "forniture-3d.project." + localStorage.getItem("forniture-3d.active"),
      )!,
    ),
  );
async function blank(p: Page) {
  await p.goto("/");
  for (const name of [
    "Projeni oluştur",
    "Dikdörtgen",
    "Projeyi oluştur",
    "Mobilya",
  ])
    await btn(p, name).click();
}
test("checks the tucked dining group and restores its own custom finishes after parking", async ({
  page: p,
}) => {
  const errors: string[] = [];
  p.on("pageerror", (e) => errors.push(e.message));
  await blank(p);
  await btn(p, "Yemek masası").click();
  await expect(p.locator(".product")).toHaveCount(6);
  await p.locator(".product").filter({ hasText: "Yuvarlak yemek" }).click();
  const radius = p.getByLabel("Yarıçap", { exact: true });
  await radius.fill("57,5");
  await radius.press("Enter");
  await expect(p.getByLabel("Derinlik", { exact: true })).toHaveCount(0);
  await btn(p, "Çap").click();
  await expect(p.getByLabel("Çap", { exact: true })).toHaveValue("115");
  await btn(p, "Renk ve doku").click();
  await expect(p.getByLabel("Parça seç").locator("option")).toHaveText([
    "Masa tablası",
    "Masa ayağı",
    "Sandalye iskeleti",
    "Oturma minderi",
    "Sandalye sırtı",
  ]);
  await btn(p, "Traverten").click();
  await p.getByLabel("Parça seç").selectOption("legs");
  await expect(btn(p, "Traverten")).toHaveCount(0);
  await btn(p, "Metal").click();
  await p.getByLabel("Parça seç").selectOption("seat");
  const field = p.getByLabel("HEX renk kodu");
  await field.fill("#c85529");
  await field.press("Enter");
  await btn(p, "Yerleştir").click();
  const original = (await data(p)).rooms[0].items;
  expect(original).toHaveLength(1);
  expect(original[0]).toMatchObject({
    kind: "roundDining",
    topMaterial: "travertine",
    legMaterial: "metal",
    parts: { seat: "#c85529" },
  });
  expect(original[0].w).toBeGreaterThan(149);
  await btn(p, "Çalışma alanına al").click();
  const parked = await data(p);
  expect(parked.rooms[0].items).toEqual([]);
  expect(parked.staged).toEqual(original);
  await expect(p.locator(".dock-item img")).toHaveAttribute(
    "src",
    /^data:image\/png/,
  );
  await p.locator(".dock-item").click();
  await btn(p, "Vazgeç").click();
  expect(await data(p)).toEqual(parked);
  await btn(p, "Çalışma alanı").click();
  const scene = p.getByTestId("scene");
  await p
    .locator(".dock-item")
    .dragTo(scene, { targetPosition: { x: 170, y: 350 } });
  expect(await data(p)).toEqual(parked);
  await expect(btn(p, "Yerleştir")).toBeDisabled();
  await expect(p.locator(".notice.warning")).toContainText("sınır");
  await btn(p, "Vazgeç").click();
  expect(await data(p)).toEqual(parked);
  await btn(p, "Çalışma alanı").click();
  await p.locator(".dock-item").dragTo(scene);
  await expect.poll(async () => (await data(p)).rooms[0].items.length).toBe(1);
  const placed = await data(p);
  expect(placed.staged).toHaveLength(0);
  expect(placed.rooms[0].items[0]).toMatchObject({
    id: original[0].id,
    topMaterial: "travertine",
    parts: { seat: "#c85529" },
  });
  await btn(p, "Geri al (⌘Z)").click();
  expect(await data(p)).toEqual(parked);
  await btn(p, "Çalışma alanı").click();
  await p.locator(".dock-item").click();
  await btn(p, "Çalışma alanı").click();
  await p.locator(".dock-row .icon").click();
  await expect(btn(p, "Yerleştir")).toHaveCount(0);
  expect((await data(p)).staged).toEqual([]);
  expect(errors).toEqual([]);
});
test("wall slider added from room sketch does not spawn a connected room", async ({
  page: p,
}) => {
  await p.goto("/");
  for (const name of ["Projeni oluştur", "Dikdörtgen", "Kapı ekle"])
    await btn(p, name).click();
  await p.getByLabel("Kapı tipi").selectOption("balcony");
  await btn(p, "Kapıyı yerleştir").click();
  await btn(p, "Projeyi oluştur").click();
  const result = await data(p);
  expect(result.rooms).toHaveLength(1);
  expect(result.rooms[0].items).toMatchObject([{ kind: "balcony", w: 174 }]);
  await btn(p, "Yapı").click();
  await expect(
    p.locator(".product").filter({ hasText: "Balkon kapısı" }),
  ).toBeVisible();
});
test("laminate can be applied to every floor and reversed in one step", async ({
  page: p,
}) => {
  await p.goto("/?plan=110&view=2d");
  await p.locator(".room-list button").filter({ hasText: "Salon" }).click();
  await btn(p, "Yüzeyler").click();
  await btn(p, "Laminat").click();
  await btn(p, "Gri meşe").click();
  const one = await data(p);
  expect(
    one.rooms.filter((r) => r.finish === "laminate").map((r) => r.name),
  ).toEqual(["Salon"]);
  await btn(p, "Zemini tüm eve uygula").click();
  await expect(btn(p, "Tüm odalarda aynı zemin")).toBeDisabled();
  const all = await data(p);
  expect(
    all.rooms.filter((r) => r.floor === "#bbb8b0" && r.finish === "laminate"),
  ).toHaveLength(8);
  await btn(p, "Geri al (⌘Z)").click();
  expect(await data(p)).toEqual(one);
});

test("a round rug uses one radius, rejects oversize, restores its diameter and remains circular after undo", async ({
  page: p,
}) => {
  await blank(p);
  await btn(p, "Halı").click();
  await p.locator(".product").filter({ hasText: "Yuvarlak halı" }).click();
  const radius = p.getByLabel("Yarıçap", { exact: true });
  await expect(radius).toHaveValue("94");
  await expect(p.getByLabel("Genişlik", { exact: true })).toHaveCount(0);
  await radius.fill("0");
  await radius.press("Enter");
  await expect(btn(p, "Yerleştir")).toBeDisabled();
  await radius.fill("450");
  await radius.press("Enter");
  await expect(btn(p, "Yerleştir")).toBeDisabled();
  await radius.fill("90,25");
  await radius.press("Enter");
  await btn(p, "Yerleştir").click();
  const i = (await data(p)).rooms[0].items[0];
  expect(i).toMatchObject({ kind: "roundRug", w: 180.5, d: 180.5 });
  await btn(p, "Çap").click();
  const diameter = p.getByLabel("Çap", { exact: true });
  await expect(diameter).toHaveValue("180.5");
  await diameter.fill("191");
  await diameter.press("Enter");
  await expect.poll(async () => (await data(p)).rooms[0].items[0].d).toBe(191);
  await btn(p, "Geri al (⌘Z)").click();
  expect((await data(p)).rooms[0].items[0]).toEqual(i);
});

test("countertop and cabinet buttons recolor the two surfaces independently and preserve the door count", async ({
  page: p,
}) => {
  await blank(p);
  await p.getByLabel("Mobilya ara").fill("evyeli");
  await p.locator(".product").first().click();
  await btn(p, "Renk ve doku").click();
  const pair = p.getByRole("group", { name: "Parça seç" });
  await expect(pair.getByRole("button")).toHaveText([
    "Tezgâh üstü",
    "Dolaplar",
  ]);
  await expect(btn(p, "Tezgâh üstü")).toHaveAttribute("aria-pressed", "true");
  const hex = p.getByLabel("HEX renk kodu");
  await hex.fill("#e2cdaf");
  await hex.press("Enter");
  await btn(p, "Dolaplar").click();
  await hex.fill("#669977");
  await hex.press("Enter");
  await btn(p, "Yerleştir").click();
  const [sink] = (await data(p)).rooms[0].items;
  expect(sink).toMatchObject({
    kind: "sinkUnit",
    counter: "#e2cdaf",
    color: "#669977",
    doors: 2,
  });
  await btn(p, "Tezgâh üstü").click();
  await expect(hex).toHaveValue("#e2cdaf");
  await btn(p, "Rengi sıfırla").click();
  expect((await data(p)).rooms[0].items[0]).toMatchObject({
    counter: "#f4eee3",
    color: "#669977",
  });
  await btn(p, "Geri al (⌘Z)").click();
  expect((await data(p)).rooms[0].items[0]).toEqual(sink);
});

test("the three-seat sofa shows two pillow groups and resets the paired pillows in one step", async ({
  page: p,
}) => {
  await blank(p);
  await btn(p, "Kanepe").click();
  await p.locator(".product").filter({ hasText: "Üçlü kanepe" }).click();
  await btn(p, "Renk ve doku").click();
  const parts = p.getByLabel("Parça seç");
  await expect(
    parts.locator("option").filter({ hasText: /yastık/i }),
  ).toHaveText(["Kare yastıklar", "Dikdörtgen yastık"]);
  await parts.selectOption({ label: "Kare yastıklar" });
  await btn(p, "Petrol").click();
  await parts.selectOption({ label: "Dikdörtgen yastık" });
  await btn(p, "Safran").click();
  await btn(p, "Yerleştir").click();
  const sofa = (await data(p)).rooms[0].items[0];
  expect(sofa.parts).toEqual({ pillow1: "#365c5d", pillow2: "#ca9246" });
  await parts.selectOption("pillow1");
  await btn(p, "Rengi sıfırla").click();
  expect((await data(p)).rooms[0].items[0].parts).toEqual({
    pillow2: "#ca9246",
  });
  await btn(p, "Geri al (⌘Z)").click();
  expect((await data(p)).rooms[0].items[0]).toEqual(sofa);
});
test("a floor lamp shows three direct finish buttons with no separate trim", async ({
  page: p,
}) => {
  await blank(p);
  await btn(p, "Aydınlatma").click();
  await p.locator(".product").first().click();
  await btn(p, "Renk ve doku").click();
  const buttons = p
    .getByRole("group", { name: "Parça seç" })
    .getByRole("button");
  await expect(buttons).toHaveText(["Şapka", "Gövde", "Kaide"]);
  await btn(p, "Şapka").click();
  await btn(p, "Petrol").click();
  await btn(p, "Kaide").click();
  await btn(p, "Ceviz").click();
  await btn(p, "Yerleştir").click();
  const lamp = (await data(p)).rooms[0].items[0];
  expect(lamp.kind).toBe("lamp");
  expect(lamp.color).toBe("#365c5d");
  expect(lamp.parts).toEqual({ base: "#764728" });
});

test("Mutfak → Tüm ev → Yüzeyler uses the entire home and restores all finishes in a single undo", async ({
  page: p,
}) => {
  await p.goto("/?plan=110&view=3d");
  const before = await data(p);
  await p.locator(".room-list button").filter({ hasText: "Mutfak" }).click();
  await p.locator("button.room-row").filter({ hasText: "Tüm ev" }).click();
  await btn(p, "Yüzeyler").click();
  const scope = p.getByLabel("Yüzeylerin uygulanacağı alan");
  await expect(scope).toHaveValue("");
  await expect(p.getByText("Farklı kaplamalar", { exact: true })).toBeVisible();
  await expect(p.locator(".floor-choices [aria-pressed=true]")).toHaveCount(0);
  await expect(btn(p, "Zemini tüm eve uygula")).toHaveCount(0);
  expect(await data(p)).toEqual(before);
  await btn(p, "Parke").click();
  const after = await data(p);
  expect(after.rooms).toEqual(
    before.rooms.map((r) => ({ ...r, floor: "#deb991", finish: undefined })),
  );
  await btn(p, "Geri al (⌘Z)").click();
  expect(await data(p)).toEqual(before);
  await btn(p, "Yinele (⇧⌘Z)").click();
  expect(await data(p)).toEqual(after);
  await btn(p, "Laminat").click();
  await btn(p, "Gri meşe").click();
  expect((await data(p)).rooms).toEqual(
    before.rooms.map((r) => ({ ...r, finish: "laminate", floor: "#bbb8b0" })),
  );
  await scope.selectOption({ label: "Mutfak" });
  await expect(btn(p, "Oda seç")).toContainText("Mutfak");
  await btn(p, "Seramik").click();
  const mixed = await data(p);
  expect(
    mixed.rooms.filter((r) => r.finish === "tile").map((r) => r.name),
  ).toEqual(["Mutfak"]);
  await btn(p, "Oda seç").click();
  await p
    .locator(".room-choice .popup button")
    .filter({ hasText: "Tüm ev" })
    .click();
  await expect(scope).toHaveValue("");
  await expect(p.getByText("Farklı kaplamalar", { exact: true })).toBeVisible();
});

test("shared tint does not replace different materials and surface reset follows the visible scope", async ({
  page: p,
}) => {
  await p.goto("/?plan=110&view=2d");
  await btn(p, "Yüzeyler").click();
  const before = await data(p);
  const field = p.getByLabel("HEX renk kodu");
  await expect(field).toHaveValue("");
  await expect(field).toHaveAttribute("aria-invalid", "false");
  await field.fill("#c9d5da");
  await field.press("Enter");
  const tinted = await data(p);
  expect(tinted.rooms).toEqual(
    before.rooms.map((r) => ({ ...r, floor: "#c9d5da" })),
  );
  await btn(p, "Duvar rengi #d6ddcb").click();
  const walls = await data(p);
  expect(walls.rooms).toEqual(
    tinted.rooms.map((r) => ({ ...r, wall: "#d6ddcb" })),
  );
  await btn(p, "Tüm evin yüzeylerini sıfırla").click();
  expect((await data(p)).rooms).toEqual(
    before.rooms.map((r) => ({
      ...r,
      wall: "#f2ece1",
      floor: "#deb991",
      finish: undefined,
    })),
  );
  await btn(p, "Geri al (⌘Z)").click();
  expect(await data(p)).toEqual(walls);
  await p
    .getByLabel("Yüzeylerin uygulanacağı alan")
    .selectOption({ label: "Mutfak" });
  await btn(p, "Odanın yüzeylerini sıfırla").click();
  expect((await data(p)).rooms).toEqual(
    walls.rooms.map((r) =>
      r.name === "Mutfak"
        ? { ...r, wall: "#f2ece1", floor: "#deb991", finish: undefined }
        : r,
    ),
  );
});
