import type { Metadata } from "next";
import { Outfit } from "next/font/google";
import "./globals.css";
import { ThemeProvider } from "@/components/theme-provider";

const outfit = Outfit({
  subsets: ["latin"],
  variable: "--font-outfit",
  weight: ["300", "400", "500", "600", "700", "800"],
});

export const metadata: Metadata = {
  title: "KantechRH — Inteligência Comportamental & Gestão de Talentos",
  description:
    "Plataforma corporativa de diagnóstico comportamental, mapeamento de Soft Skills e engenharia de equipes de alta performance.",
  icons: {
    icon: "/icon-kantech.png",
    shortcut: "/icon-kantech.png",
    apple: "/icon-kantech.png",
  },
  openGraph: {
    title: "KantechRH — Inteligência Comportamental & Gestão de Talentos",
    description:
      "Plataforma corporativa de diagnóstico comportamental, mapeamento de Soft Skills e engenharia de equipes de alta performance.",
    images: [
      {
        url: "https://www.kantechrh.com.br/assets/thumb_pagina.jpg",
        width: 1024,
        height: 1024,
        alt: "KAN — A sua potencialidade máxima",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    images: ["https://www.kantechrh.com.br/assets/thumb_pagina.jpg"],
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="pt-BR" suppressHydrationWarning>
      <body className={`${outfit.variable} font-sans antialiased`}>
        <ThemeProvider
          attribute="class"
          defaultTheme="light"
          enableSystem={false}
          disableTransitionOnChange
        >
          {children}
        </ThemeProvider>
      </body>
    </html>
  );
}
