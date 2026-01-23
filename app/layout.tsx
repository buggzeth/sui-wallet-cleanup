import type { Metadata } from "next";
// 1. Import the fonts from next/font/google
import { Outfit, Space_Mono } from "next/font/google";
import "./globals.css";
import { Providers } from "@/components/Providers";

// 2. Configure the fonts
const outfit = Outfit({ 
  subsets: ["latin"],
  variable: "--font-outfit", // We will use this var in CSS
  weight: ["400", "700", "900"],
  display: "swap",
});

const spaceMono = Space_Mono({ 
  subsets: ["latin"], 
  variable: "--font-space-mono", // We will use this var in CSS
  weight: ["400", "700"],
  display: "swap",
});

export const metadata: Metadata = {
  title: "SUI LAUNDROMAT // SPAM DETECTOR",
  description: "Detect and clean spam NFTs on Sui. Mobile First.",
  viewport: "width=device-width, initial-scale=1, maximum-scale=1",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      {/* 3. Add the font variables to the body className */}
      <body className={`${outfit.variable} ${spaceMono.variable} min-h-screen overflow-x-hidden selection:bg-hot-pink selection:text-white`}>
        <Providers>
          {children}
        </Providers>
      </body>
    </html>
  );
}