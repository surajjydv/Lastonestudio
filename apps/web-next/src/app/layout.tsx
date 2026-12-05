import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "LAST ONE STUDIO — Film, Commercials, Editing & Creative Marketplace",
  description: "International creative media and film production house."
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
      </head>
      <body>{children}</body>
    </html>
  );
}
