"use client";
import Link from "next/link";
import {BRAND_NAME,BRAND_TAGLINE} from "@/lib/brand";
import {cx} from "@/components/ui/classes";
import type {NavigationState} from "@/hooks/use-navigation";
export function Footer({navigation}:{navigation:NavigationState}){
 const {pathname}=navigation;
 return (
<footer className="border-t border-solid border-mm-border px-4 py-3 text-sm text-mm-muted sm:px-6">
          <div className="mx-auto flex w-full max-w-[1680px] flex-wrap items-center justify-between gap-x-6 gap-y-1">
            <p className="m-0">{BRAND_NAME} · {BRAND_TAGLINE}</p>
            <nav aria-label="Legal information" className="flex flex-wrap items-center gap-x-4 gap-y-1">
              <Link href="/privacy" onNavigate={event=>{event.preventDefault();navigation.navigate("/privacy");}} aria-current={pathname==="/privacy"?"page":undefined} className={cx("mm-focus inline-flex min-h-11 items-center rounded-mm-control px-1 transition-colors hover:text-mm-primary hover:underline",pathname==="/privacy"&&"font-semibold text-mm-primary")}>Privacy Policy</Link>
              <Link href="/terms" onNavigate={event=>{event.preventDefault();navigation.navigate("/terms");}} aria-current={pathname==="/terms"?"page":undefined} className={cx("mm-focus inline-flex min-h-11 items-center rounded-mm-control px-1 transition-colors hover:text-mm-primary hover:underline",pathname==="/terms"&&"font-semibold text-mm-primary")}>Terms of Use</Link>
            </nav>
          </div>
        </footer>
 );
}
