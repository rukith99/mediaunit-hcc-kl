import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import { Toaster } from "@/components/ui/sonner";
import "./globals.css";

const googleSans = localFont({
  src: "./fonts/GoogleSans-Variable.woff2",
  variable: "--font-google-sans",
  weight: "400 700",
  display: "swap",
});

/** Secondary font, used for figures (amounts, counters). */
const geist = localFont({
  src: "./fonts/Geist-Variable.woff2",
  variable: "--font-geist",
  weight: "100 900",
  display: "swap",
});

export const metadata: Metadata = {
  title: "Crusaders' Media Unit · Holy Cross College, Kalutara",
  description:
    "Help Crusaders' Media at Holy Cross College, Kalutara equip its media lab. Give any amount or sponsor a whole item.",};

export const viewport: Viewport = {
  themeColor: "#ffffff",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`${googleSans.variable} ${geist.variable} h-full`}
    >
      <body className="min-h-full font-sans">
        {children}
        <Toaster
          position="bottom-center"
          offset={96}
          toastOptions={{
            classNames: {
              toast:
                "!rounded-full !bg-foreground !text-white !border-0 !shadow-soft !py-2.5 !px-5 !w-auto !font-semibold",
            },
          }}
        />
      </body>
    </html>
  );
}
