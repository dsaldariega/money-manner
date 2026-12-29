"use client";
import {useSyncExternalStore} from "react";
import {isDemoMode} from "@/lib/workspace-mode";
const subscribe=()=>()=>{};
const serverSnapshot=()=>null;
export function useDemoMode(){return useSyncExternalStore<boolean|null>(subscribe,isDemoMode,serverSnapshot);}
