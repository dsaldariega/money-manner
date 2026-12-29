"use client";
import {useEffect} from "react";
import {Button} from "@/components/ui/button";
import {Card} from "@/components/ui/card";
export default function WorkspaceError({error,reset}:{error:Error&{digest?:string};reset:()=>void}){
 useEffect(()=>{console.error("MoneyManner workspace route error",error);},[error]);
 return <Card className="flex min-h-[240px] flex-col items-center justify-center gap-3 text-center"><h1 className="m-0 text-lg font-semibold">Unable to open this page</h1><p className="m-0 text-sm text-mm-muted">Your local records have not been reset. Try opening the page again.</p><Button onClick={reset}>Try again</Button></Card>;
}
