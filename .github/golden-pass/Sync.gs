// Private standalone project. No web app, public sheet or inbound form.
const ENDPOINT = 'https://www.serandibweddingplanning.web.lk/GoldenPassStudio?api=pass-sync';
const HEADINGS = ['Desk ID','Enquiry','Channel','Received','Member','Registered','Client','Phone','Home area','Age','Facebook','Instagram','Services','Package','Wedding','Venue','Coupon','Note','Follow review'];

function installGoldenPassSync(){
  checkOwner_();
  const p=PropertiesService.getUserProperties();
  p.deleteProperty('revision');
  const applied=syncGoldenPass();
  if(!applied)throw Error('Wait for the current sync to finish.');
  if(!ScriptApp.getProjectTriggers().some(t=>t.getHandlerFunction()==='syncGoldenPass')){
    ScriptApp.newTrigger('syncGoldenPass').timeBased().everyMinutes(1).create();
  }
  console.log('Golden Pass private sync installed. No other tabs are managed.');
}

function checkOwner_(){
  if(Session.getEffectiveUser().getEmail().toLowerCase()!==INBOX)throw Error('Use the business owner account.');
}

function callStudio_(payload){
  const key=PropertiesService.getUserProperties().getProperty('PASS_SYNC_V1');
  if(!key||!/^[0-9a-f]{96}$/.test(key))throw Error('This project has not been paired.');
  const res=UrlFetchApp.fetch(ENDPOINT,{
    method:'post',contentType:'application/json',payload:JSON.stringify(payload),
    headers:{'X-Serandib-Sync':key},followRedirects:false,muteHttpExceptions:true
  });
  if(res.getResponseCode()!==200)throw Error('Private sync unavailable ('+res.getResponseCode()+').');
  const data=JSON.parse(res.getContentText());
  if(!data||data.ok!==true)throw Error('Incomplete Studio response.');
  return data;
}

function syncGoldenPass(){
  checkOwner_();
  const lock=LockService.getUserLock();
  if(!lock.tryLock(1000))return false;
  try{
    const state=PropertiesService.getUserProperties();
    const revision=Date.now()-Number(state.getProperty('lastCheck')||0)<3600000 ? state.getProperty('revision') : '';
    const data=callStudio_({action:'read',revision:revision||''});
    if(data.unchanged && revision && data.revision===revision)return true;
    if(data.version!==1||!Array.isArray(data.rows)||!Array.isArray(data.removed)||!Array.isArray(data.samples)||
        !/^[0-9a-f]{64}$/.test(data.revision)||data.rows.length>100)throw Error('Invalid register response.');
    const book=SpreadsheetApp.openById(SHEET_ID);
    const sheet=book.getSheetByName('Golden Pass');
    if(!sheet || sheet.getSheetId()!==GOLDEN_TAB_ID)throw Error('Check Golden Pass tab.');
    writePassRows_(sheet,data);
    SpreadsheetApp.flush();
    const outgoing=data.rows.filter(item=>item.notify).map(item=>item.cells);
    for(const test of data.samples){
      outgoing.push(['',test.ticket,test.channel,'Test','TEST ONLY','Sample','SERANDIB QA','', 'Sample area','26','Sample profile','Sample profile','Digital invitations','Sample','Sample date','Sample venue','F100-DEMO-DEMO-DEMO-DEMO','Test email only. No customer or booking was created.','']);
    }
    const receipts=[];
    for(const cells of outgoing.slice(0,20)){
      const ticket=cells[1];
      if(!/^ENQ-[A-F0-9]{12}$/.test(ticket))throw Error('Invalid enquiry reference.');
      const label='sent.'+ticket;
      if(!state.getProperty(label)){
        if(!goldenPassAlert(mailFields_(cells)))throw Error('Check the notification format.');
        state.setProperty(label,'1');
      }
      receipts.push(ticket);
    }
    if(receipts.length){
      callStudio_({action:'ack',tickets:receipts});
      receipts.forEach(ticket=>state.deleteProperty('sent.'+ticket));
    }
    state.setProperties({revision:data.revision,lastCheck:String(Date.now())});
    console.log('Golden Pass synced. Active rows: '+data.rows.length+'. Notifications acknowledged: '+receipts.length+'.');
    return true;
  }finally{lock.releaseLock()}
}

function writePassRows_(sheet,data){
  if(sheet.getName()!=='Golden Pass'||sheet.getSheetId()!==GOLDEN_TAB_ID)throw Error('Unexpected destination.');
  const width=HEADINGS.length;
  const header=sheet.getRange(1,1,1,width).getDisplayValues()[0];
  if(HEADINGS.some((v,i)=>v!==header[i]))throw Error('Golden Pass headings changed.');
  const idPattern=/^SWP-F[0-9]{3,}$/;
  const active=new Map(),removed=new Set(data.removed);
  for(const id of removed)if(!idPattern.test(id))throw Error('Invalid deletion reference.');
  for(const item of data.rows){
    const c=item.cells;
    if(!Array.isArray(c)||c.length!==width||!c.every(v=>typeof v==='string')||!idPattern.test(c[4])||
       c[0]!=='GP-'+c[4]||active.has(c[4])||removed.has(c[4]))throw Error('Conflicting register references.');
    active.set(c[4],c);
  }
  const end=sheet.getLastRow();
  const previous=end>1?sheet.getRange(2,1,end-1,width).getDisplayValues():[];
  const drop=[],updates=[],seen=new Set();
  previous.forEach((c,index)=>{
    const id=c[4],row=index+2;
    if(!idPattern.test(id))return;
    const owned=c[0]==='GP-'+id || (/^(WA|Web)-/.test(c[0])&&/^ENQ-[A-F0-9]{12}$/.test(c[1]));
    if(!owned){
      if(active.has(id)||removed.has(id))throw Error('Check an unrecognised member row.');
      return;
    }
    if(removed.has(id)){drop.push(row);return}
    if(!active.has(id))return;
    if(seen.has(id))throw Error('Duplicate member in Golden Pass.');
    seen.add(id);
    const next=active.get(id);
    if(next.some((v,j)=>v!==c[j]))updates.push([row,next]);
  });
  let row=end;
  for(const [id,c] of active)if(!seen.has(id))updates.push([++row,c]);
  if(row>sheet.getMaxRows())sheet.insertRowsAfter(sheet.getMaxRows(),row-sheet.getMaxRows());
  for(const [n,cells] of updates){
    const literal=cells.map(v=>/^[=+@-]/.test(v)?"'"+v:v);
    sheet.getRange(n,1,1,width).setNumberFormat('@').setValues([literal]).setBackground('#fcebbe')
      .setFontColor('#4a350e').setWrap(true).setVerticalAlignment('middle');
    sheet.getRange(n,1,1,2).setBackground('#eac373').setFontWeight('bold');
    sheet.setRowHeight(n,66);
  }
  for(const n of drop.reverse()){
    const row=sheet.getRange(n,1,1,width).getDisplayValues()[0];
    if(!removed.has(row[4])||row[4]!==previous[n-2][4]||row[0]!==previous[n-2][0])throw Error('Member moved during sync.');
    if(sheet.getLastColumn()>width && !sheet.getRange(n,width+1,1,sheet.getLastColumn()-width).isBlank())
      throw Error('Unrelated content beside the row. Check Golden Pass.');
    sheet.deleteRow(n);
  }
}

function mailFields_(c){
  const lines=['GOLDEN PASS | '+c[1],'Member | '+c[4],'Registered | '+c[5],'Home | '+c[8],'Age | '+c[9],
    'Facebook | '+c[10],'Instagram | '+c[11],'Wedding | '+c[14],'Venue | '+c[15],'Note | '+c[17],
    'Channel | '+c[2],'Packages | '+c[13]];
  return [c[3],c[6],c[7],lines.join('\n'),c[12],c[16]];
}
