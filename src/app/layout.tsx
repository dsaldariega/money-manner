import type { Metadata } from "next";
import { cookies } from "next/headers";
import "./globals.css";
import { BRAND_NAME, BRAND_DESCRIPTION } from "@/lib/brand";
import { Roboto } from "next/font/google";
import { WebAnalytics } from "@/components/web-analytics";
import { AppShell } from "@/components/app-shell";
import { ThemeProvider, type ThemePreference } from "@/components/theme-provider";

const roboto = Roboto({
  subsets: ["latin"],
  weight: ["400", "500", "700"],
  variable: "--font-roboto",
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
  const initialPreference: ThemePreference = savedTheme === "system" || savedTheme === "dark" ? savedTheme : "light";

  return (
    <html lang="en" data-theme={initialPreference === "dark" ? "dark" : "light"}>
      <body className={roboto.variable}>
        <ThemeProvider initialPreference={initialPreference}>
          <AppShell>{children}</AppShell>
        </ThemeProvider>
        {process.env.NODE_ENV==="production"&&process.env.VERCEL_ENV==="production"&&<WebAnalytics/>}
      </body>
    </html>
  );
}
