/** Presentation-only pagination. Repositories and feature views own data selection. */
export const DEFAULT_PAGE_SIZE=25;
export const PAGE_SIZE_OPTIONS:readonly number[]=[25,50,100];

export function paginationState(count:number,page:number,rowsPerPage:number,options:readonly number[]=PAGE_SIZE_OPTIONS){
 const size=Number.isFinite(rowsPerPage)&&rowsPerPage>0?Math.max(1,Math.floor(rowsPerPage)):DEFAULT_PAGE_SIZE;
 const total=Number.isFinite(count)?Math.max(0,Math.floor(count)):0;
 const last=Math.max(0,Math.ceil(total/size)-1);
 const current=Math.min(Math.max(0,Number.isFinite(page)?Math.floor(page):0),last);
 const sizes=Array.from(new Set([...options.filter(n=>Number.isInteger(n)&&n>0),size])).sort((a,b)=>a-b);
 return {size,total,last,current,sizes,first:total?current*size+1:0,end:Math.min((current+1)*size,total)};
}
