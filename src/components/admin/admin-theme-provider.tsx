"use client";

import { useEffect } from "react";
import { ThemeProvider } from "next-themes";

export function AdminThemeProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  useEffect(() => {
    return () => {
      document.documentElement.classList.remove("dark");
    };
  }, []);

  return (
    <ThemeProvider
      attribute="class"
      defaultTheme="light"
      enableSystem={false}
      storageKey="aura-admin-theme"
    >
      {children}
    </ThemeProvider>
  );
}