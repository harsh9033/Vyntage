import type { Metadata } from "next";
import Link from "next/link";
import { StoreHydration } from "@/components/StoreHydration";
import { Navbar } from "@/components/Navbar";
import "./globals.css";

export const metadata: Metadata = {
  title: "Vyntage Marketplace",
  description: "Buy and sell pre-loved finds on Vyntage Marketplace.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body>
        <StoreHydration />
        <header className="site-header">
          <div className="site-header-inner">
            <Link href="/" className="brand">Vyntage</Link>
            <Navbar />
          </div>
        </header>
        <main className="site-main">{children}</main>
        <footer className="site-footer">Vyntage Marketplace</footer>
      </body>
    </html>
  );
}
