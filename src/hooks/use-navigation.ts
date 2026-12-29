"use client";
import {useState,useTransition} from "react";
import {usePathname,useRouter} from "next/navigation";

/** Let Next own routing; pending state only controls immediate visual feedback. */
export function useNavigation(){
 const pathname=usePathname(),router=useRouter();
 const [destination,setDestination]=useState<string|null>(null);
 const [isPending,startTransition]=useTransition();
 const pendingHref=isPending&&destination!==pathname?destination:null;
 function navigate(href:string){
  if(href===pathname&&!isPending)return;
  setDestination(href);
  startTransition(()=>router.push(href));
 }
 return {pathname,pendingHref,navigate};
}
export type NavigationState=ReturnType<typeof useNavigation>;
