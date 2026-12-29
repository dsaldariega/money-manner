import Image from "next/image";
import {BRAND_NAME} from "@/lib/brand";

export function Brand() {
  return <div className="flex min-w-0 items-center gap-3"><Image src="/brand/moneymanner-mark.svg" alt="" width={36} height={36} className="shrink-0" /><div className="min-w-0"><div className="truncate text-lg font-bold tracking-tight">{BRAND_NAME}</div><div className="truncate text-xs text-mm-muted">Personal finance</div></div></div>;
}
