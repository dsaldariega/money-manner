import type { Metadata } from "next";
import "./globals.css";
import { BRAND_NAME, BRAND_DESCRIPTION } from "@/lib/brand";
import { Inter } from "next/font/google";
import { WebAnalytics } from "@/components/providers/web-analytics";
import { AppShell } from "@/components/layout/app-shell";
import { ThemeProvider } from "@/components/providers/theme-provider";

// Static, constant bootstrap: resolve legacy cookie/local preferences before paint.
const themeBootstrap = `(()=>{let p="system";const valid=v=>v==="light"||v==="dark"||v==="system";try{const c=document.cookie.split(";").map(v=>v.trim()).find(v=>v.startsWith("budgetnest-theme="));const v=c?.slice("budgetnest-theme=".length);if(valid(v))p=v;else{const l=localStorage.getItem("budgetnest-theme");if(valid(l))p=l;}}catch{}const m=p==="system"?(matchMedia("(prefers-color-scheme: dark)").matches?"dark":"light"):p;document.documentElement.dataset.theme=m;document.documentElement.style.colorScheme=m;})();`;

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
  display: "swap",
});

export const metadata: Metadata = {
  title: {
    default: BRAND_NAME,
    template: `%s | ${BRAND_NAME}`
  },
  description: BRAND_DESCRIPTION,
  applicationName: BRAND_NAME,
  openGraph: { title: BRAND_NAME, description: BRAND_DESCRIPTION, type: "website", siteName: BRAND_NAME },
  twitter: { card: "summary", title: BRAND_NAME, description: BRAND_DESCRIPTION }
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {

  return (
    <html lang="en" className={inter.variable} data-theme="light" suppressHydrationWarning>
      <head><script dangerouslySetInnerHTML={{__html:themeBootstrap}}/></head>
      <body className="font-sans antialiased">
        <ThemeProvider>
          <AppShell>{children}</AppShell>
        </ThemeProvider>
        {process.env.NODE_ENV==="production"&&process.env.VERCEL_ENV==="production"&&<WebAnalytics/>}
      </body>
    </html>
  );
}
