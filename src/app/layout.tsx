import type { Metadata } from "next";
import { Archivo, Bangers, Comic_Neue } from "next/font/google";
import "./globals.css";

const bangersComic = Bangers({
  variable: "--font-comic-head",
  subsets: ["latin"],
  weight: ["400"],
  display: "swap",
});

const comicNeue = Comic_Neue({
  variable: "--font-comic-body",
  subsets: ["latin"],
  weight: ["400", "700"],
  style: ["normal", "italic"],
  display: "swap",
});

const archivoBold = Archivo({
  variable: "--font-display-ui",
  subsets: ["latin"],
  weight: ["700", "800", "900"],
  style: ["normal", "italic"],
  display: "swap",
});

export const metadata: Metadata = {
  title: "ZESTPOP — All-Natural Sparkling Citrus & Ginger Craft Soda",
  description:
    "Beat the 3PM crash with ZESTPOP. Real orange, fresh lime, crushed ginger, and zero crash — experienced as an interactive motion-comic product launch.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${bangersComic.variable} ${comicNeue.variable} ${archivoBold.variable} antialiased`}
    >
      <body className="min-h-screen bg-[#F4F4F5] text-[#121214] font-comic-body selection:bg-[#A3E635] selection:text-[#121214]">
        <a href="#main-comic" className="skip-link">
          Skip to comic story
        </a>
        {children}
      </body>
    </html>
  );
}
