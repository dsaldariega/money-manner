import {test} from "node:test";
import assert from "node:assert/strict";
import {readdirSync} from "node:fs";
import {join} from "node:path";
import {navItems,navigationLabel} from "../../lib/navigation";

function routes(dir:string,prefix=""):string[]{
 const found:string[]=[];
 for(const item of readdirSync(dir,{withFileTypes:true})){
  if(item.isFile()&&item.name==="page.tsx")found.push(prefix||"/");
  if(item.isDirectory()){
   const next=item.name.startsWith("(")&&item.name.endsWith(")")?prefix:prefix+"/"+item.name;
   found.push(...routes(join(dir,item.name),next));
  }
 }
 return found;
}
test("route groups preserve all existing public and financial URLs",()=>{
 const actual=routes("src/app").sort();
 const expected=["/","/accounts","/activity","/budgets","/goals","/loans","/recurring","/reports","/settings","/subscriptions","/transactions","/about","/privacy","/terms"].sort();
 assert.deepEqual(actual,expected);
});
test("sidebar configuration has nine unique valid destinations and matching labels",()=>{
 const actual=new Set(routes("src/app"));
 assert.equal(navItems.length,9);
 assert.equal(new Set(navItems.map(item=>item.href)).size,9);
 for(const item of navItems){assert.ok(actual.has(item.href));assert.equal(navigationLabel(item.href),item.label);}
 assert.equal(navigationLabel("/settings"),"Settings");
 assert.equal(navigationLabel("/privacy"),"Privacy Policy");
 assert.equal(navigationLabel("/terms"),"Terms of Use");
});
