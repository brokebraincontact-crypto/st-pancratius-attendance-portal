import type { Metadata } from "next";
import "@fontsource-variable/inter";
import "@fontsource-variable/plus-jakarta-sans";
import "@fontsource-variable/playfair-display";
import "./globals.css";
import { Toaster } from "sonner";

export const metadata: Metadata = {
  title: "St Pancratius Secondary School Ebe | Attendance Portal",
  description: "Staff attendance portal for St Pancratius Secondary School Ebe. Secure sign-in, location-verified attendance, and real-time admin oversight.",
  icons: { icon: "/favicon.svg" },
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="en"><body className="font-sans antialiased">{children}<Toaster position="top-right" richColors toastOptions={{ style: { fontFamily: "Inter Variable, system-ui, sans-serif" } }}/></body></html>;
}
