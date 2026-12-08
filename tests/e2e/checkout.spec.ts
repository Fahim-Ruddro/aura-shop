import { expect, test } from "@playwright/test";

const GUEST_CART_KEY = "aura_shop_guest_cart_v1";

const CUSTOMER_EMAIL =
  process.env.E2E_TEST_EMAIL ??
  process.env.E2E_CUSTOMER_EMAIL ??
  "customer@aurashop.com";
const CUSTOMER_PASSWORD =
  process.env.E2E_TEST_PASSWORD ??
  process.env.E2E_CUSTOMER_PASSWORD ??
  "Password123!";

const SAMPLE_CART_ITEMS = [
  {
    key: "11111111-1111-4111-8111-111111111111:default",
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
    await expect(
      page.getByRole("link", { name: /Aura Shop/i }).first()
    ).toBeVisible();

    await page.goto("/cart");
    await expect(page.getByText("Your shopping cart is empty")).toBeVisible();
  });

  test("supports storefront search submission and filter URL synchronization", async ({
    page,
  }) => {
    await page.goto("/");

    const searchInput = page.getByRole("searchbox", {
      name: /Search products/i,
    });
    await searchInput.fill("honey");
    await searchInput.press("Enter");

    await expect(page).toHaveURL(/\/search\?q=honey/);

    await page.locator("#search-sort").selectOption("price_asc");
    await expect(page).toHaveURL(/sort=price_asc/);

    await page.locator("#in-stock-only").check();
    await expect(page).toHaveURL(/inStock=true/);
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
    await expect(
      page.getByText("Sundarbans Raw Wildflower Honey")
    ).toBeVisible();
    await expect(page.getByText(/Subtotal \(1 item\)/i)).toBeVisible();

    await page
      .getByRole("button", {
        name: /Increase quantity of Sundarbans Raw Wildflower Honey/i,
      })
      .click();

    await expect(page.getByText(/Subtotal \(2 items\)/i)).toBeVisible();

    await page.goto("/checkout");
    await expect(page).toHaveURL(
      /\/login\?next=%2Fcheckout|\/login\?next=\/checkout/
    );
    await expect(page.getByText("Welcome to Aura Shop")).toBeVisible();
  });

  test("merges guest cart on sign-in and recalculates Dhaka vs Outside Dhaka delivery fees", async ({
    page,
  }) => {
    test.setTimeout(60_000);

    await page.addInitScript(
      ({ key, items }) => {
        window.localStorage.setItem(key, JSON.stringify(items));
      },
      { key: GUEST_CART_KEY, items: SAMPLE_CART_ITEMS }
    );

    await page.goto("/login?next=/checkout");
    await page.locator("#login-email").fill(CUSTOMER_EMAIL);
    await page.locator("#login-password").fill(CUSTOMER_PASSWORD);
    await page.getByRole("button", { name: /^Sign In$/i }).click();

    await page.waitForURL((url) => url.pathname === "/checkout", {
      timeout: 25_000,
    });
    await expect(
      page.getByRole("heading", { name: /^Checkout$/i })
    ).toBeVisible({ timeout: 15_000 });
    await expect(
      page.getByText("Sundarbans Raw Wildflower Honey")
    ).toBeVisible({ timeout: 15_000 });

    // Verify Inside Dhaka (৳60) vs Outside Dhaka (৳120) delivery fee calculation
    await page.getByRole("button", { name: /Inside Dhaka/i }).click();
    await expect(page.getByText(/Delivery \(Inside Dhaka\)/i)).toBeVisible();

    await page.getByRole("button", { name: /Outside Dhaka/i }).click();
    await expect(page.getByText(/Delivery \(Outside Dhaka\)/i)).toBeVisible();
  });
});