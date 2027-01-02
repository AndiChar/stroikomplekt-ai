import type { Metadata } from "next";
import "./globals.css";
import "./stroikomplekt.css";
import "highlight.js/styles/atom-one-dark.css";

export const metadata: Metadata = {
  title: "Стройкомплект ИИ",
  description: "ИИ-платформа",
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="ru">
      <body>{children}</body>
    </html>
  );
}