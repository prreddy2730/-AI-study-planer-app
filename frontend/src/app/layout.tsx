import type { Metadata } from "next";
import { Inter, Outfit, Instrument_Serif } from "next/font/google";
import "./globals.css";
import { OfflineBanner } from "@/components/ui/OfflineBanner";
import { ToastProvider } from "@/components/ui/ToastProvider";
import { QueryProvider } from "@/components/providers/QueryProvider";
import { AuthProvider } from "@/components/providers/AuthProvider";
import { ThemeApplier } from "@/components/providers/ThemeApplier";

const inter = Inter({
  variable: "--font-sans",
  subsets: ["latin"],
});

// Display face for headings. Self-hosted alongside Inter so the app makes no
// request to fonts.googleapis.com on first paint.
const outfit = Outfit({
  variable: "--font-display",
  subsets: ["latin"],
});

const instrumentSerif = Instrument_Serif({
  variable: "--font-serif",
  weight: "400",
  subsets: ["latin"],
  style: ["normal", "italic"],
});

export const metadata: Metadata = {
  title: "AI Study Planner",
  description: "Your intelligent academic companion",
};

/**
 * Resolves the theme while the browser is still parsing the document, so the
 * first frame is already correct. Applying it from an effect instead — which is
 * what the app did — repainted after hydration and dark-mode users saw a white
 * flash on every hard load.
 *
 * Reads the same store the app writes (zustand's persisted `theme-storage`),
 * falls back to the pre-store `theme` key, then to the OS setting. Wrapped in
 * try/catch because storage can be unavailable in private browsing.
 */
const THEME_SCRIPT = `(function(){try{if(!localStorage.getItem("glacier-light-v1")){localStorage.setItem("glacier-light-v1","1");localStorage.setItem("theme-storage",JSON.stringify({state:{theme:"light"},version:0}));}var s=null,r=localStorage.getItem("theme-storage");if(r){s=(JSON.parse(r).state||{}).theme||null}if(s===null){s=localStorage.getItem("theme")}var d=s==="dark"||(s==="system"&&window.matchMedia("(prefers-color-scheme: dark)").matches);document.documentElement.classList.toggle("dark",d)}catch(e){}})()`;

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    // suppressHydrationWarning: the script below edits this element's class list
    // before React hydrates, so the DOM legitimately differs from the markup.
    <html
      lang="en"
      className={`${inter.variable} ${outfit.variable} ${instrumentSerif.variable}`}
      suppressHydrationWarning
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />
      </head>
      <body>
        <QueryProvider>
          <AuthProvider>
            {/* Keeps the class in step with the store once the app is running */}
            <ThemeApplier />
            <OfflineBanner />
            <ToastProvider>{children}</ToastProvider>
          </AuthProvider>
        </QueryProvider>
      </body>
    </html>
  );
}
