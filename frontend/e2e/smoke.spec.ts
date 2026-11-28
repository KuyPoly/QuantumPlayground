import { expect, test } from "@playwright/test";

test("home lists the three games and each opens its setup screen", async ({ page }) => {
  const errors: string[] = [];
  page.on("console", (msg) => msg.type() === "error" && errors.push(msg.text()));

  await page.goto("/");
  await expect(page.getByRole("heading", { name: /learn quantum algorithms/i })).toBeVisible();

  for (const title of ["Treasure Hunt", "Secret Code", "Melody Detective"]) {
    await page.goto("/");
    await page.getByRole("main").getByRole("link", { name: new RegExp(title) }).click();
    await expect(page.getByRole("heading", { name: title })).toBeVisible();
    await page.getByRole("button", { name: "Start", exact: true }).click();
    // Treasure Hunt has its play screen (intro first); the other games are still placeholders.
    if (title === "Treasure Hunt") await expect(page.getByRole("button", { name: "Start match" })).toBeVisible();
    else await expect(page.getByText("Game screen coming soon")).toBeVisible();
  }

  // The backend may be off during frontend-only runs; ignore its failed health check.
  expect(errors.filter((e) => !e.includes("/api/"))).toEqual([]);
});
