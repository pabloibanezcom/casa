import type { Metadata, Viewport } from "next";
import { Figtree, Sora } from "next/font/google";
import { Providers } from "./providers";
import "./globals.css";

const body = Figtree({ subsets: ["latin"], weight: ["400", "500", "600"], variable: "--font-body" });
const display = Sora({ subsets: ["latin"], weight: ["200", "300", "400", "600"], variable: "--font-display" });

const preview = process.env.VERCEL_ENV === "preview";
const icons = preview ? "/icons/preview-" : "/icons/";

export const metadata: Metadata = {
  title: preview ? "Casa (preview)" : "Casa",
  description: "Panel de control de la casa",
  icons: { icon: `${icons}icon.svg`, apple: `${icons}apple-touch-icon.png` },
  appleWebApp: { capable: true, title: preview ? "Casa Prev" : "Casa", statusBarStyle: "black-translucent" },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#1a1f26",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="es" className={`${body.variable} ${display.variable}`}>
      <head>
        {/* HA OAuth: lets the iOS app use this origin as its client_id (apps/mobile). */}
        <link rel="redirect_uri" href="casa://auth" />
      </head>
      <body>
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
