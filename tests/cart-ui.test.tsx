import React from "react";
import { act, cleanup, render } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { CartProvider, useCart } from "@/context/cart-context";
import { CartPageClient } from "@/components/storefront/cart-page-client";

vi.mock("@/lib/supabase/client", () => ({
  createClient: () => ({
    auth: {
      getUser: vi.fn().mockResolvedValue({ data: { user: null } }),
      onAuthStateChange: vi.fn().mockReturnValue({
        data: { subscription: { unsubscribe: vi.fn() } },
      }),
    },
  }),
}));

vi.mock("next/link", () => ({
  default: ({
    href,
    children,
    ...rest
  }: {
    href: string;
    children: React.ReactNode;
  }) => (
    <a href={href} {...rest}>
      {children}
    </a>
  ),
}));

vi.mock("next/image", () => ({
  default: (props: React.ImgHTMLAttributes<HTMLImageElement>) => (
    <img alt={props.alt ?? ""} {...props} />
  ),
}));

function TestAddButton() {
  const { addItem } = useCart();
  return (
    <button
      type="button"
      onClick={() =>
        void addItem({
          productId: "11111111-1111-1111-1111-111111111111",
          variantId: null,
          productName: "Aromatic Chinigura Rice",
          productSlug: "aromatic-chinigura-rice",
          variantName: "2kg Pack",
          imageUrl: null,
          unitPrice: 380,
          maxStock: 8,
          quantity: 1,
        })
      }
    >
      Seed Cart Item
    </button>
  );
}

describe("CartProvider + CartPageClient Integration", () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  afterEach(() => {
    cleanup();
  });

  it("renders empty state, adds item, and updates quantity steppers", async () => {
    const view = render(
      <CartProvider>
        <TestAddButton />
        <CartPageClient />
      </CartProvider>
    );

    expect(
      await view.findByText("Your shopping cart is empty")
    ).toBeTruthy();

    await act(async () => {
      view.getByText("Seed Cart Item").click();
    });

    expect(await view.findByText("Aromatic Chinigura Rice")).toBeTruthy();
    expect(view.getByText(/Subtotal \(1 item\)/i)).toBeTruthy();

    await act(async () => {
      view
        .getByRole("button", {
          name: /Increase quantity of Aromatic Chinigura Rice/i,
        })
        .click();
    });

    expect(await view.findByText(/Subtotal \(2 items\)/i)).toBeTruthy();
  });
});
