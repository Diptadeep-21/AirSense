import type { Metadata } from "next";
import "./globals.css";
import { AuthProvider } from "@/lib/auth";
import { Navbar } from "@/components/layout/Navbar";
import { BackendWakeup } from "@/components/layout/BackendWakeup";

export const metadata: Metadata = {
  title: "AirSense India — Urban Air Quality Intelligence",
  description:
    "AI-powered geospatial source attribution, hyperlocal forecasting, enforcement intelligence, and multilingual citizen health advisories.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className="min-h-screen flex flex-col">
        <AuthProvider>
          <BackendWakeup />
          <Navbar />
          <main className="flex-1">{children}</main>
        </AuthProvider>
      </body>
    </html>
  );
}
