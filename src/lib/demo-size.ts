export const DEMO_SIZES=[750,2000,10000] as const;
export type DemoSize=(typeof DEMO_SIZES)[number];
export const DEMO_SIZE_OPTIONS:readonly {value:DemoSize;label:string;detail:string}[]=[
 {value:750,label:"Standard",detail:"Everyday sample finances"},
 {value:2000,label:"Extended",detail:"More transaction history"},
 {value:10000,label:"Performance",detail:"Large-record exploration"}
];
export function isDemoSize(value:unknown):value is DemoSize{return DEMO_SIZES.some(size=>size===value);}
