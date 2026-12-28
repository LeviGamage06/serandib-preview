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

function couponTab(){
 const rows=Array.from({length:101},()=>Array(9).fill(''));
 rows[0].splice(0,4,'Coupon code','Status','Applies to','How to manage coupons');
 rows[1].splice(0,4,'ORDINARY','ON','Bridal dressing','Keep these notes');
 rows[2][3]='Instructions';
 const gold=[];
 return {rows,gold,getName:()=>'Coupons',getSheetId:()=>153519439,getMaxRows:()=>101,setColumnWidth(n){assert.ok(n>=6&&n<=9)},
  getRange(n,col,count=1,width=1){
   assert.ok(col>=6&&col+width<=10);
   const data=rows.slice(n-1,n-1+count);
   return {
    getDisplayValues:()=>data.map(row=>row.slice(col-1,col-1+width)),
    getFormulas:()=>data.map(row=>row.slice(col-1,col-1+width).map(v=>v.startsWith('=')?v:'')),
    setValues(values){data.forEach((row,i)=>row.splice(col-1,width,...values[i]));return this},
    clearContent(){for(const row of data)row.fill('',col-1,col-1+width);return this},
    setNumberFormat(){return this},setBackground(c){gold.push([n,col,count,width,c]);return this},
    setFontColor(){return this},setFontWeight(){return this},setVerticalAlignment(){return this},setNote(){return this},clearFormat(){}
   };
  }};
}
test("Private Coupons F:I displays available codes in gold without overwriting current or future rules",()=>{
 const sheet=couponTab();
 const all=Array.from({length:100},(_,i)=>{
  const item=member('SWP-F'+String(i+1).padStart(3,'0'));
  item.cells[16]='F100-ABCD-1234-EFAA-'+String(i+1).padStart(4,'0');return item;
 });
 const first=all[0],last=all[99];
 const write=(rows,removed=[])=>app.writeCouponRows_(sheet,{rows,removed});
 write([]);write(all);write(all);
 assert.equal(sheet.rows[100][5],last.cells[16]);
 assert.equal(sheet.rows[1][6],'ON');
 assert.ok(sheet.gold.some(r=>r.join()==='2,6,100,1,#eac373'));
 sheet.rows[2].splice(0,3,'FUTURE','OFF','Custom digital invitation');
 const regular=sheet.rows.map(r=>r.slice(0,5));
 first.cells[1]='ENQ-123456789ABC';last.used=true;
 write(all);
 assert.equal(sheet.rows[1][6],'OFF');assert.equal(sheet.rows[100][6],'OFF');
 write(all.slice(1),[first.cells[4]]);
 assert.equal(sheet.rows[1][5],all[1].cells[16]);
 assert.equal(sheet.rows[100][5],'');
 assert.deepEqual(sheet.rows.map(r=>r.slice(0,5)),regular);
 const mirror=JSON.stringify(sheet.rows.map(r=>r.slice(5)));
 assert.ok(!mirror.includes(first.cells[16]));
 assert.doesNotMatch(mirror,/Test member|2025550101|ENQ-/);
 assert.throws(()=>write([last,last]));
 assert.throws(()=>app.writeCouponRows_({...sheet,getSheetId:()=>1234},{rows:[],removed:[]}));
 sheet.rows[3][5]='=MANUAL()';
 assert.throws(()=>write(all));
 assert.equal(sheet.rows[3][5],'=MANUAL()');
});
