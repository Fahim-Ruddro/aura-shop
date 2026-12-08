import { expect, test } from "@playwright/test";

const CUSTOMER_EMAIL =
  process.env.E2E_CUSTOMER_EMAIL ?? "customer@aurashop.com";
const CUSTOMER_PASSWORD =
  process.env.E2E_CUSTOMER_PASSWORD ?? "Password123!";
const STAFF_EMAIL = process.env.E2E_STAFF_EMAIL ?? "staff@aurashop.com";
const STAFF_PASSWORD = process.env.E2E_STAFF_PASSWORD ?? "Password123!";

const ADMIN_ROUTES = [
  "/admin",
  "/admin/orders",
  "/admin/products",
  "/admin/categories",
  "/admin/inventory",
  "/admin/customers",
  "/admin/coupons",
  "/admin/banners",
  "/admin/reports",
  "/admin/staff",
  "/admin/settings",
  "/admin/activity-log",
];

test.describe("Admin RBAC & End-to-End COD Order Fulfillment", () => {
  test("blocks unauthenticated users from opening any /admin page", async ({
    page,
  }) => {
    test.setTimeout(60_000);

    for (const route of ADMIN_ROUTES) {
      await page.goto(route, { waitUntil: "domcontentloaded" });
      await expect(page).toHaveURL(/\/login/);
    }
  });

  test("blocks a logged-in customer from opening any /admin page", async ({
    page,
  }) => {
    test.setTimeout(60_000);

    await page.goto("/login");
    await page.locator("#login-email").fill(CUSTOMER_EMAIL);
    await page.locator("#login-password").fill(CUSTOMER_PASSWORD);
    await page.getByRole("button", { name: /^Sign In$/i }).click();

    await page.waitForURL((url) => !url.pathname.startsWith("/login"), {
      timeout: 20_000,
    });

    for (const route of ADMIN_ROUTES) {
      await page.goto(route, { waitUntil: "domcontentloaded" });
      await expect(page).not.toHaveURL(new RegExp(`^.*${route}(?:\\?.*)?$`));
      await expect(page).toHaveURL(/\/\?error=unauthorized|\/$/);
    }
  });

  test("customer places a Cash on Delivery order and staff takes it to Delivered", async ({
    page,
  }) => {
    test.setTimeout(60_000);

    // 1. Customer signs in
    await page.goto("/login");
    await page.locator("#login-email").fill(CUSTOMER_EMAIL);
    await page.locator("#login-password").fill(CUSTOMER_PASSWORD);
    await page.getByRole("button", { name: /^Sign In$/i }).click();

    await page.waitForURL((url) => !url.pathname.startsWith("/login"), {
      timeout: 20_000,
    });

    // 2. Navigate to catalog search and open the first available in-stock product
    await page.goto("/search?inStock=true");
    const firstProductLink = page.locator('a[href^="/products/"]').first();
    await expect(firstProductLink).toBeVisible({ timeout: 15_000 });
    await firstProductLink.click();

    // 3. Add product to cart and proceed to checkout
    const addToCartBtn = page.getByRole("button", { name: /Add to Cart/i });
    await expect(addToCartBtn).toBeEnabled({ timeout: 10_000 });
    await addToCartBtn.click();

    await page.goto("/checkout");
    await expect(
      page.getByRole("heading", { name: /^Checkout$/i })
    ).toBeVisible({ timeout: 15_000 });

    // 4. Fill shipping details & choose Cash on Delivery (COD)
    await page.locator("#checkout-name").fill("Ayesha Rahman");
    await page.locator("#checkout-phone").fill("01711000001");
    await page.locator("#checkout-city").fill("Dhaka");
    await page.locator("#checkout-area").fill("Dhanmondi");
    await page
      .locator("#checkout-address")
      .fill("House 18, Road 5, Dhanmondi, Dhaka");
    await page
      .getByRole("button", { name: /Cash on Delivery \(COD\)/i })
      .click();

    await page
      .getByRole("button", { name: /Place COD Order/i })
      .click();

    // 5. Capture the generated ORD-... number on confirmation page
    await page.waitForURL("**/order-confirmation/**", { timeout: 25_000 });
    const orderNumberLocator = page.getByText(/ORD-\d{8}-[A-Z0-9]+/).first();
    await expect(orderNumberLocator).toBeVisible({ timeout: 15_000 });
    const orderNumber = (await orderNumberLocator.textContent())!.trim();

    // 6. Clear both cookies and browser storage so customer session is completely reset
    await page.context().clearCookies();
    await page.evaluate(() => {
      window.localStorage.clear();
      window.sessionStorage.clear();
    });

    // 7. Sign in as Staff and wait for /admin/orders to fully render
    await page.goto("/login?next=/admin/orders");
    await page.locator("#login-email").fill(STAFF_EMAIL);
    await page.locator("#login-password").fill(STAFF_PASSWORD);
    await page.getByRole("button", { name: /^Sign In$/i }).click();

    await page.waitForURL("**/admin/orders**", { timeout: 20_000 });
    await expect(
      page.getByRole("heading", { name: /Orders/i }).first()
    ).toBeVisible({ timeout: 20_000 });

    // Verify Staff cannot access Admin-only settings page
    await page.goto("/admin/settings");
    await expect(page).toHaveURL(/\/admin\?error=forbidden/, {
      timeout: 15_000,
    });

    // 8. Locate the new COD order in /admin/orders and open detail page
    await page.goto(`/admin/orders?q=${encodeURIComponent(orderNumber)}`);
    const orderRowLink = page
      .getByRole("link", { name: new RegExp(orderNumber, "i") })
      .first();
    await expect(orderRowLink).toBeVisible({ timeout: 15_000 });
    await orderRowLink.click();

    await page.waitForURL("**/admin/orders/**", { timeout: 15_000 });

    // 9. Staff advances order through confirmed -> packed -> shipped -> delivered
    const transitions: Array<{
      nextStatus: "confirmed" | "packed" | "shipped" | "delivered";
      followingOption: "packed" | "shipped" | "delivered" | "returned";
    }> = [
      { nextStatus: "confirmed", followingOption: "packed" },
      { nextStatus: "packed", followingOption: "shipped" },
      { nextStatus: "shipped", followingOption: "delivered" },
      { nextStatus: "delivered", followingOption: "returned" },
    ];

    for (const step of transitions) {
      const transitionSelect = page.locator("#next-status");
      await expect(transitionSelect).toBeVisible({ timeout: 10_000 });
      await transitionSelect.selectOption(step.nextStatus);

      const submitBtn = page.getByRole("button", {
        name: new RegExp(`^Mark as ${step.nextStatus}$`, "i"),
      });
      await expect(submitBtn).toBeEnabled({ timeout: 10_000 });
      await submitBtn.click();

      // Wait until the submitted option is gone AND the next valid option is present
      await expect(
        page.locator(`#next-status option[value="${step.nextStatus}"]`)
      ).toHaveCount(0, { timeout: 15_000 });
      await expect(
        page.locator(`#next-status option[value="${step.followingOption}"]`)
      ).toHaveCount(1, { timeout: 15_000 });
    }

    // 10. Confirm delivered timeline entry and automatic COD payment status = Paid
    const deliveredTimelineItem = page
      .getByRole("listitem")
      .filter({ hasText: /delivered/i })
      .filter({ hasText: /from shipped/i })
      .first();
    await expect(deliveredTimelineItem).toBeVisible({ timeout: 15_000 });

    await expect(page.getByRole("main")).toContainText(/Payment:\s*paid/i, {
      timeout: 15_000,
    });
  });
});