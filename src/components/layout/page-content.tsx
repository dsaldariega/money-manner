"use client";
import type {ReactNode} from "react";
import {PageContentSkeleton} from "./page-content-skeleton";
import {navigationLabel} from "@/lib/navigation";

export function PageContent({children,pendingHref}:{children:ReactNode;pendingHref:string|null}){
 return <main id="main-content" tabIndex={-1} className="@container mx-auto w-full max-w-[1680px] min-w-0 flex-1 px-4 py-4 sm:px-6 sm:py-5">
  {pendingHref&&<PageContentSkeleton label={"Opening "+navigationLabel(pendingHref)+"…"}/>}
  <div hidden={Boolean(pendingHref)} inert={Boolean(pendingHref)} className="w-full min-w-0 max-w-full">{children}</div>
 </main>;
}
