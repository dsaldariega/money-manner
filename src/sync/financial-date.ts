/** Financial records store calendar days, not instants. Legacy portable exports also used ISO timestamps. Preserve the written calendar day without a timezone conversion. */
export function portableFinancialDate(value:unknown,allowTimestamp=false):string{
 if(typeof value!=="string")throw new Error("Invalid financial date.");
 const plain=/^\d{4}-\d{2}-\d{2}$/.test(value);
 const timestamp=allowTimestamp&&/^\d{4}-\d{2}-\d{2}T(?:[01]\d|2[0-3]):[0-5]\d:[0-5]\d(?:\.\d{1,3})?(?:Z|[+-]\d{2}:\d{2})$/.test(value)&&Number.isFinite(Date.parse(value));
 if(!plain&&!timestamp)throw new Error("Invalid financial date.");
 const day=value.slice(0,10),parsed=new Date(day+"T00:00:00Z");
 if(!Number.isFinite(parsed.getTime())||parsed.toISOString().slice(0,10)!==day)throw new Error("Invalid financial date.");
 return day;
}
