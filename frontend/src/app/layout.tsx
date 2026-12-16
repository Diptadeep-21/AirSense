import type { Metadata } from "next";
import "@fontsource/source-serif-4/600.css";
import "@fontsource/source-serif-4/700.css";
import "@fontsource/ibm-plex-sans/400.css";
import "@fontsource/ibm-plex-sans/500.css";
import "@fontsource/ibm-plex-sans/600.css";
import "@fontsource/ibm-plex-mono/400.css";
import "@fontsource/ibm-plex-mono/500.css";
import "./globals.css";
import { AuthProvider } from "@/lib/auth";
import { Navbar } from "@/components/layout/Navbar";
import { BackendWakeup } from "@/components/layout/BackendWakeup";

export const metadata: Metadata = {
  title: "AirSense India — Urban Air Quality Intelligence",
  description:
    "Geospatial source attribution, hyperlocal 72-hour forecasting, enforcement dispatch, and multilingual public health advisories for Indian cities.",
  icons: {
    icon: "data:image/svg+xml,<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 32 32'><rect width='32' height='32' rx='4' fill='%2314213D'/><text x='16' y='22' font-family='Georgia,serif' font-size='18' font-weight='bold' fill='%23FAF8F4' text-anchor='middle'>A</text></svg>",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className="min-h-screen flex flex-col bg-canvas text-ink font-sans">
        <AuthProvider>
          <BackendWakeup />
          <Navbar />
          <main className="flex-1">{children}</main>
        </AuthProvider>
      </body>
    </html>
  );
}
