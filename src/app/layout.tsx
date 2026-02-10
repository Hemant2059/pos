import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import { Toaster } from "@/components/ui/sonner";
import { DatabaseInit } from "@/components/layout/database-init";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "RetailPOS | Lite & Fast",
  description: "Local-first Retail Billing Desktop Application",
};

import { AuthGuard } from "@/components/layout/auth-guard";
import { SidebarWrapper } from "@/components/layout/sidebar-wrapper";
import { AppLifecycle } from "@/components/layout/app-lifecycle";

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="dark">
      <body
        className={`${geistSans.variable} ${geistMono.variable} antialiased bg-background text-foreground`}
      >
        <DatabaseInit />
        <AuthGuard>
          <AppLifecycle />
          <SidebarWrapper>
            {children}
          </SidebarWrapper>
        </AuthGuard>
        <Toaster position="top-right" />
      </body>
    </html>
  );
}


