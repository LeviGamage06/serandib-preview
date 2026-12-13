// Private time trigger only. No web app, public endpoint, or email sending.
const OWNER = 'levi.quidedge@gmail.com';
const HEADERS = ['Gmail ID','Submitted UTC','Couple','Reply email','Phone / WhatsApp',
  'Wedding date','City','Guests','Language','Service','Message','Venues','Shortlist URL','Consent'];
const XLSX = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
function install() {
  syncEnquiries();
  if (!ScriptApp.getProjectTriggers().some(t => t.getHandlerFunction()==='syncEnquiries'))
    ScriptApp.newTrigger('syncEnquiries').timeBased().everyMinutes(10).create();
}

// Read only the fixed, uncompressed worksheet used by enquiry.js.
// Do not open imported workbooks, invoke formulas, or extract arbitrary ZIPs.
function decodeRows(bytes) {
  if (bytes.length>100000) throw Error('Oversize enquiry');
  const u16=i=>(bytes[i]&255)+256*(bytes[i+1]&255);
  const u32=i=>u16(i)+65536*u16(i+2);
  const str=(a,b)=>Utilities.newBlob(bytes.slice(a,b)).getDataAsString('UTF-8');
  for(let p=0; p+30<=bytes.length && u32(p)===0x04034b50;) {
    const size=u32(p+18), start=p+30+u16(p+26)+u16(p+28);
    if(start+size>bytes.length || u16(p+8)!==0 || u32(p+22)!==size) throw Error('Invalid entry');
    if(str(p+30,p+30+u16(p+26))==='xl/worksheets/sheet1.xml') {
      const xml=str(start,start+size);
      if(!xml.includes('SERANDIB    /    WEDDING ENQUIRY')) throw Error('Unknown template');
      const values=[];
      const cells=/<x:c r="B(\d+)" s="\d+" t="str"><x:v>([^<]*)<\/x:v><\/x:c>/g;
      let match;
      while((match=cells.exec(xml))) {
        if(Number(match[1])!==values.length+2) throw Error('Unexpected field');
        values.push(match[2].replace(/&gt;/g,'>').replace(/&lt;/g,'<').replace(/&amp;/g,'&').replace(/_x005F_/gi,'_'));
      }
      if(values.length!==13 || values[12]!=='on'||!values[1]||!values[2].includes('@')) throw Error('Incomplete enquiry');
      return values;
    }
    p=start+size;
  }
  throw Error('Missing worksheet');
}

function getRecord(id) {
  const msg=Gmail.Users.Messages.get('me',id,{format:'full'});
  const header=k=>(msg.payload.headers.find(h=>h.name.toLowerCase()===k)||{}).value||'';
  if(!/@formsubmit\.co>?$/i.test(header('from')) ||
    !/dkim=pass[^;]*@formsubmit\.co\b/i.test(header('authentication-results'))) return null;
  const parts=[msg.payload];
  while(parts.length) {
    const part=parts.pop();
    parts.push(...(part.parts||[]));
    if(!/^Serandib-enquiry-\d+\.xlsx$/.test(part.filename||'')||part.body.size>100000) continue;
    const body=part.body.attachmentId ? Gmail.Users.Messages.Attachments.get('me',id,part.body.attachmentId) : part.body;
    return [id,...decodeRows(Utilities.base64DecodeWebSafe(body.data))];
  }
  return null;
}

function syncEnquiries() {
  if(Gmail.Users.getProfile('me').emailAddress.toLowerCase()!==OWNER) throw Error('Wrong owner');
  const lock=LockService.getScriptLock();
  if(!lock.tryLock(3000)) return;
  try {
    const store=PropertiesService.getScriptProperties();
    let sheet=store.getProperty('sheet');
    if(!sheet) {
      sheet=Sheets.Spreadsheets.create({properties:{title:'Serandib · Enquiry register'},sheets:[{properties:{title:'Enquiries',gridProperties:{frozenRowCount:1}}}]}).spreadsheetId;
      store.setProperty('sheet',sheet);
    }
    const api=Sheets.Spreadsheets.Values;
    const rows=api.get(sheet,'Enquiries!A:A').values||[];
    if(!rows.length) api.update({values:[HEADERS]},sheet,'Enquiries!A1:N1',{valueInputOption:'RAW'});
    const seen=new Set(rows.map(r=>r[0]));
    let token,errors=0;
    do {
      const query={q:'from:formsubmit.co has:attachment filename:xlsx subject:"New Serandib wedding enquiry" newer_than:30d',maxResults:100};
      if(token) query.pageToken=token;
      const page=Gmail.Users.Messages.list('me',query);
      for(const item of page.messages||[]) {
        if(seen.has(item.id)) continue;
        let row;
        try { row=getRecord(item.id); } catch(err) { errors++; continue; }
        if(!row) { errors++; continue; }
        store.setProperty('pending','1');
        api.append({values:[row]},sheet,'Enquiries!A:N',{valueInputOption:'RAW'});
        seen.add(item.id);
      }
      token=page.nextPageToken;
    } while(token);
    const file=store.getProperty('excel');
    if(!file || store.getProperty('pending')) {
      const url='https://www.googleapis.com/drive/v3/files/'+encodeURIComponent(sheet)+'/export?mimeType='+encodeURIComponent(XLSX);
      const response=UrlFetchApp.fetch(url,{headers:{Authorization:'Bearer '+ScriptApp.getOAuthToken()},followRedirects:false});
      const blob=response.getBlob().setName('Serandib Enquiries.xlsx');
      if(response.getResponseCode()!==200 || !blob.getContentType().startsWith(XLSX)) throw Error('Excel export failed');
      if(file) Drive.Files.update({},file,blob);
      else store.setProperty('excel',Drive.Files.create({name:blob.getName(),mimeType:XLSX},blob).id);
      store.deleteProperty('pending');
    }
    if(errors) throw Error('Check sender authentication or attachment format for '+errors+' message(s).');
  } finally { lock.releaseLock(); }
}
