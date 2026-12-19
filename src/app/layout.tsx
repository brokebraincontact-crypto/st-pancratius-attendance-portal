import type { Metadata } from "next";
import "./globals.css";
import { Toaster } from "sonner";

export const metadata: Metadata = {
  title: "St. Pancratius Secondary School, Ebe",
  description: "School information, current notices and staff portal for St. Pancratius Secondary School in Ebe, Enugu State.",
  icons: { icon: "/favicon.svg" },
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="en"><body className="font-sans antialiased">{children}<Toaster position="top-right" richColors toastOptions={{ style: { fontFamily: "Inter, system-ui, sans-serif" } }}/></body></html>;
}
