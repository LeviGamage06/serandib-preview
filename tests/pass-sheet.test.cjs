// Exercise the same private Apps Script reconciliation logic with fictional, in-memory rows.
const {test}=require("node:test");
const assert=require("node:assert/strict");
const {readFileSync}=require("node:fs");
const vm=require("node:vm");
const code=readFileSync(require("node:path").join(__dirname,"../.github/golden-pass/Sync.gs"),"utf8");
const app=vm.createContext({GOLDEN_TAB_ID:18});
vm.runInContext(code,app);
const labels=vm.runInContext("HEADINGS",app);
function fakeSheet(){
 const rows=[Array.from(labels)];
 return {rows,getName:()=>"Golden Pass",getSheetId:()=>18,getMaxRows:()=>1000,getLastColumn:()=>19,getLastRow:()=>rows.length,
  deleteRow:n=>rows.splice(n-1,1),setRowHeight(){},
  getRange(n,col,count,width){return {
   getDisplayValues:()=>rows.slice(n-1,n-1+count).map(r=>r.slice(col-1,col-1+width)),
   setValues([cells]){rows[n-1]=cells.map(c=>c.replace(/^'/,""));return this},
   setNumberFormat(){return this},setBackground(){return this},setFontWeight(){return this},
   setFontColor(){return this},setWrap(){return this},setVerticalAlignment(){return this}
  }}
 };
}
const member=id=>({cells:["GP-"+id,"","","",id,"Registered","Test member","+12025550101","","","","","","","","","Test coupon","","Pass available"]});
test("Golden Pass updates one row per member, removes only explicit deletions and keeps unrelated data",()=>{
 const tab=fakeSheet(),one=member("SWP-F001"),two=member("SWP-F002");
 const write=(rows,removed=[])=>app.writePassRows_(tab,{rows,removed});
 write([one,two]);write([one,two]);
 assert.equal(tab.rows.length,3);
 one.cells[1]="ENQ-123456789ABC";one.cells[2]="WhatsApp";
 write([one,two]);
 assert.equal(tab.rows.length,3);
 assert.equal(tab.rows[1][1],"ENQ-123456789ABC");
 assert.equal(app.mailFields_(one.cells)[3].split("\n")[10],"Channel | WhatsApp");
 tab.rows.push(["Manual note"]);
 write([two],["SWP-F001"]);
 assert.deepEqual(tab.rows.slice(1).map(c=>c[0]),["GP-SWP-F002","Manual note"]);
 write([],["SWP-F001","SWP-F002"]);
 write([],["SWP-F001","SWP-F002"]);
 assert.deepEqual(tab.rows.slice(1),[["Manual note"]]);
});
test("Wrong tabs, altered columns and conflicting member IDs fail before writing",()=>{
 const sheet=fakeSheet(),item=member("SWP-F001");
 const run=target=>app.writePassRows_(target,{rows:[item],removed:[]});
 for(const name of ["WhatsApp","Website Enquiries","Golden Pass Backup"])assert.throws(()=>run({...sheet,getName:()=>name}));
 assert.throws(()=>run({...sheet,getSheetId:()=>1}));
 assert.throws(()=>app.writePassRows_(sheet,{rows:[item],removed:["SWP-F001"]}));
 sheet.rows[0][2]="Wrong column";assert.throws(()=>run(sheet));
 assert.equal(sheet.rows.length,1);
});
