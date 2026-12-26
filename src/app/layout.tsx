import type { Metadata, Viewport } from "next";
import "./globals.css";
import { AuthProvider } from "@/components/providers/AuthProvider";
import { ThemeProvider } from "@/components/providers/ThemeProvider";
import { PwaInstall } from "@/components/PwaInstall";
import { LocaleDocument } from "@/components/LocaleDocument";

export const metadata: Metadata = {
  title: "Global Link Enterprise - Security & Shipping Platform",
  description: "Professional security and shipping logistics platform with real-time tracking and advanced features",
  keywords: ["shipping", "logistics", "security", "tracking", "enterprise"],
  manifest: "/manifest.json",
};

export const viewport: Viewport = {
  themeColor: "#0369a1",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className="font-sans dark:bg-gray-950 dark:text-gray-100">
        <a
          href="#main-content"
          className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-[100] focus:rounded-lg focus:bg-white focus:px-4 focus:py-3 focus:text-gray-900 focus:shadow-lg"
        >
          Skip to main content
        </a>
        <ThemeProvider>
          <AuthProvider>
            <LocaleDocument />
            <div id="main-content" tabIndex={-1}>
              {children}
            </div>
            <PwaInstall />
          </AuthProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
