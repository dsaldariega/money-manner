const ZERO_DECIMAL = new Set(["BIF","CLP","DJF","GNF","ISK","JPY","KMF","KRW","PYG","RWF","UGX","VND","VUV","XAF","XOF","XPF"]);
const THREE_DECIMAL = new Set(["BHD","IQD","JOD","KWD","LYD","OMR","TND"]);
export function currencyExponent(currency:string):number {
 const code=currency.toUpperCase();if(!/^[A-Z]{3}$/.test(code))throw new Error("Unsupported currency code.");
 return ZERO_DECIMAL.has(code)?0:THREE_DECIMAL.has(code)?3:2;
}
export function assertCurrencyAmount(value:number,currency:string,label="Amount",allowZero=false,allowNegative=false):void {
 const scale=10**currencyExponent(currency),minor=Math.round(value*scale);
 if(!Number.isFinite(value)||!Number.isSafeInteger(minor)||(!allowNegative&&value<0)||(!allowZero&&value===0))throw new Error(label+" must be "+(allowNegative?"a finite":allowZero?"a non-negative":"greater than zero and a valid")+" amount.");
 if(Math.abs(value*scale-minor)>1e-7)throw new Error(label+" has more decimal places than "+currency+" supports.");
}
/** Sum in minor units for valid currency amounts, without changing persisted records. */
export function sumCurrencyAmounts(values:Iterable<number>,currency:string):number {
 const scale=10**currencyExponent(currency);
 let minor=0,legacy=0,valid=true;
 for(const value of values){const n=Math.round(value*scale);legacy+=value;if(!Number.isSafeInteger(n)||Math.abs(value*scale-n)>1e-7)valid=false;minor+=n;}
 return valid&&Number.isSafeInteger(minor)?minor/scale:legacy;
}
export function formatCurrency(value:number,currency:string):string {
 try{return new Intl.NumberFormat("en-PH",{style:"currency",currency}).format(value);}
 catch{return currency+" "+value.toLocaleString("en-PH",{maximumFractionDigits:2});}
}
