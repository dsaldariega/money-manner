/** Layout-shaped placeholder; never display stale financial values while navigating. */
export function PageContentSkeleton({label="Loading…"}:{label?:string}={}){
 return <div role="status" aria-busy="true" className="flex flex-col gap-mm-grid">
  <span className="sr-only">{label}</span>
  <div aria-hidden="true" className="flex flex-col gap-mm-grid motion-safe:animate-pulse">
   <div className="h-7 w-40 rounded-mm-control bg-mm-hover"/>
   <div className="h-4 w-2/3 max-w-sm rounded-mm-control bg-mm-hover"/>
   <div className="grid gap-mm-grid @lg:grid-cols-2 @3xl:grid-cols-3">{[0,1,2].map(i=><div key={i} className="flex min-h-24 flex-col gap-3 rounded-mm-card border border-mm-border bg-mm-surface p-4"><div className="h-3 w-24 rounded bg-mm-hover"/><div className="h-6 w-32 max-w-full rounded bg-mm-hover"/></div>)}</div>
   <div className="flex flex-col gap-4 rounded-mm-card border border-mm-border bg-mm-surface p-4">{[0,1,2,3,4].map(i=><div key={i} className="h-9 rounded-mm-control bg-mm-hover"/>)}</div>
  </div>
 </div>;
}
