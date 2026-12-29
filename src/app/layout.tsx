import type { Metadata } from "next";
import { cookies } from "next/headers";
import "./globals.css";
import { BRAND_NAME, BRAND_DESCRIPTION } from "@/lib/brand";
import { Inter } from "next/font/google";
import { WebAnalytics } from "@/components/providers/web-analytics";
import { AppShell } from "@/components/layout/app-shell";
import { ThemeProvider, type ThemePreference } from "@/components/providers/theme-provider";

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

export default async function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  const cookieStore = await cookies();
  const savedTheme = cookieStore.get("budgetnest-theme")?.value;
  const initialPreference: ThemePreference = savedTheme === "light" || savedTheme === "dark" || savedTheme === "system" ? savedTheme : "system";

  return (
    <html lang="en" className={inter.variable} data-theme={initialPreference === "dark" ? "dark" : "light"}>
      <body className="font-sans antialiased">
        <ThemeProvider initialPreference={initialPreference}>
          <AppShell>{children}</AppShell>
        </ThemeProvider>
        {process.env.NODE_ENV==="production"&&process.env.VERCEL_ENV==="production"&&<WebAnalytics/>}
      </body>
    </html>
  );
}
