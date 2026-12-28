import { chromium } from "@playwright/test";
import { writeFile } from "node:fs/promises";
const browser = await chromium.launch({
  channel: process.env.BROWSER_CHANNEL || "chrome",
  args: ["--enable-unsafe-swiftshader"],
});
try {
  const page = await browser.newPage();
  page.on("pageerror", console.error);
  page.on("console", (m) => console.log(m.text().slice(0, 140)));
  await page.goto(
    (process.env.BASE_URL || "http://localhost:5182") +
      "/scripts/thumbnails.html",
  );
  await page.waitForSelector("img[alt=loveseat]");
  const entries = await page
    .locator("img")
    .evaluateAll((imgs) => imgs.map((im) => [im.alt, im.src.split(",")[1]]));
  for (const [k, pic] of entries)
    await writeFile("public/models/" + k + ".webp", Buffer.from(pic, "base64"));
  console.log(entries.length, "models");
} finally {
  await browser.close();
}
