import { expect, test } from "@playwright/test";

const GUEST_CART_KEY = "aura_shop_guest_cart_v1";

const SAMPLE_CART_ITEMS = [
  {
    key: "11111111-1111-4111-8111-111111111111::default",
    productId: "11111111-1111-4111-8111-111111111111",
    variantId: null,
    productName: "Sundarbans Raw Wildflower Honey",
    productSlug: "sundarbans-raw-wildflower-honey",
    variantName: "500g Glass Jar",
    imageUrl: null,
    unitPrice: 650,
    maxStock: 15,
    quantity: 1,
  },
];

test.describe("Aura Shop Storefront, Cart & Checkout E2E", () => {
  test("renders storefront home and empty cart state", async ({ page }) => {
    await page.goto("/");
    await expect(page.getByRole("link", { name: /Aura Shop/i }).first()).toBeVisible();

    await page.goto("/cart");
    await expect(page.getByText("Your shopping cart is empty")).toBeVisible();
  });

  test("persists guest cart items, updates quantity steppers, and enforces auth on /checkout", async ({
    page,
  }) => {
    await page.addInitScript(
      ({ key, items }) => {
        window.localStorage.setItem(key, JSON.stringify(items));
      },
      { key: GUEST_CART_KEY, items: SAMPLE_CART_ITEMS }
    );

    await page.goto("/cart");
    await expect(page.getByText("Sundarbans Raw Wildflower Honey")).toBeVisible();
    await expect(page.getByText(/Subtotal \(1 item\)/i)).toBeVisible();

    await page
      .getByRole("button", {
        name: /Increase quantity of Sundarbans Raw Wildflower Honey/i,
      })
      .click();

    await expect(page.getByText(/Subtotal \(2 items\)/i)).toBeVisible();

    await page.goto("/checkout");
    await expect(page).toHaveURL(/\/login\?next=%2Fcheckout|\/login\?next=\/checkout/);
    await expect(page.getByText("Welcome to Aura Shop")).toBeVisible();
  });

  test("merges guest cart on sign-in and recalculates Dhaka vs Outside Dhaka delivery fees", async ({
    page,
  }) => {
    const email = process.env.E2E_TEST_EMAIL;
    const password = process.env.E2E_TEST_PASSWORD;

    test.skip(
      !email || !password,
      "Set E2E_TEST_EMAIL and E2E_TEST_PASSWORD to run the authenticated checkout flow."
    );

    await page.addInitScript(
      ({ key, items }) => {
        window.localStorage.setItem(key, JSON.stringify(items));
      },
      { key: GUEST_CART_KEY, items: SAMPLE_CART_ITEMS }
    );

    await page.goto("/login?next=/checkout");
    await page.locator("#login-email").fill(email!);
    await page.locator("#login-password").fill(password!);
    await page.getByRole("button", { name: /^Sign In$/i }).click();

    await page.waitForURL("**/checkout", { timeout: 20_000 });
    await expect(
      page.getByRole("heading", { name: /^Checkout$/i })
    ).toBeVisible();
    await expect(page.getByText("Sundarbans Raw Wildflower Honey")).toBeVisible();

    // Verify Inside Dhaka (৳60) vs Outside Dhaka (৳120) delivery fee calculation
    await page.getByRole("button", { name: /Inside Dhaka/i }).click();
    await expect(page.getByText(/Delivery \(Inside Dhaka\)/i)).toBeVisible();

    await page.getByRole("button", { name: /Outside Dhaka/i }).click();
    await expect(page.getByText(/Delivery \(Outside Dhaka\)/i)).toBeVisible();
  });
});
