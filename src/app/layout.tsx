import type { Metadata } from "next";
import "./globals.css";
import { Toaster } from "sonner";
import { RuntimeGuards } from "@/components/RuntimeGuards";
import { MotionProvider } from "@/components/MotionProvider";

export const metadata: Metadata = {
  title: "St Pancratius Secondary School Ebe | Attendance Portal",
  description: "Staff attendance portal for St Pancratius Secondary School Ebe. Secure sign-in, location-verified attendance, and real-time admin oversight.",
  icons: { icon: "/favicon.svg" },
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="en"><head><link rel="preconnect" href="https://fonts.googleapis.com"/><link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin=""/><link rel="preload" as="style" href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&family=Playfair+Display:wght@600;700&display=swap"/><link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&family=Playfair+Display:wght@600;700&display=swap"/></head><body className="font-sans antialiased"><RuntimeGuards/><MotionProvider>{children}</MotionProvider><Toaster position="top-right" richColors toastOptions={{ style: { fontFamily: "Inter, system-ui, sans-serif" } }}/></body></html>;
}
