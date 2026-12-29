"use client";
import {useState} from "react";
import {Wallet,X,FlaskConical,ShieldCheck} from "lucide-react";
import {navigateWorkspace} from "@/lib/workspace-mode";
import {BRAND_NAME,BRAND_TAGLINE} from "@/lib/brand";
import {Button} from "@/components/ui/button";
import {Modal} from "@/components/ui/modal";
import {iconButton} from "@/components/layout/layout-styles";

export function WelcomeDialog({onClose}:{onClose:()=>void}) {
 const [busy,setBusy]=useState(false),[error,setError]=useState("");
 async function explore(){
  if(busy)return;setBusy(true);setError("");
  try{const {generateDemoData}=await import("@/database/demo-data");await generateDemoData();navigateWorkspace(true);onClose();}
  catch(cause){setError(cause instanceof Error?cause.message:"Unable to open Demo Space.");setBusy(false);}
 }
 return <Modal titleId="mm-welcome-title" busy={busy} onClose={onClose}>
  <div className="flex flex-col gap-5 p-5 sm:p-8">
   <div className="flex items-start justify-between gap-2"><div className="grid size-14 place-items-center rounded-mm-card bg-mm-selected text-mm-primary"><Wallet aria-hidden="true" className="size-7"/></div><button type="button" disabled={busy} className={iconButton} aria-label="Close welcome" onClick={onClose}><X className="size-5"/></button></div>
   <div><p className="m-0 text-xs font-semibold uppercase tracking-wide text-mm-primary">Welcome to {BRAND_NAME}</p><h2 id="mm-welcome-title" className="mt-2 mb-0 text-2xl font-semibold tracking-tight">{BRAND_TAGLINE}</h2><p className="mt-2 mb-0 text-sm leading-6 text-mm-muted">Choose how you want to begin. Your personal records stay in this browser, and no sign-in is required.</p></div>
   <div className="grid gap-3 sm:grid-cols-2">
    <div className="flex flex-col gap-3 rounded-mm-card border border-mm-border p-4"><Wallet className="size-6 text-mm-primary" aria-hidden="true"/><h3 className="m-0 font-semibold">Get started</h3><p className="m-0 flex-1 text-sm text-mm-muted">Follow a short, optional guide on your dashboard to add an account, record transactions and back up your data. No data is erased.</p><Button disabled={busy} onClick={onClose}>Get started</Button></div>
    <div className="flex flex-col gap-3 rounded-mm-card border border-mm-border p-4"><FlaskConical className="size-6 text-mm-primary" aria-hidden="true"/><h3 className="m-0 font-semibold">Explore demo</h3><p className="m-0 flex-1 text-sm text-mm-muted">Try fictional finances in a separate workspace. Return to personal finances anytime.</p><Button variant="secondary" busy={busy} onClick={()=>void explore()}>Explore demo</Button></div>
   </div>
   {error&&<p role="alert" className="m-0 text-sm text-mm-danger-text">{error}</p>}
   <p className="m-0 flex items-center gap-2 text-xs text-mm-muted"><ShieldCheck aria-hidden="true" className="size-4 shrink-0"/>Your data stays under your control.</p>
  </div>
 </Modal>;
}

