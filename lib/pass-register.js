// Stored ZIP layout from enquiry.js. No remote dependencies.
const encoder = new TextEncoder();
function crc32(bytes) {
  let crc = -1;
  for (const byte of bytes) {
    crc ^= byte;
    for (let bit=0;bit<8;bit++) crc = (crc >>> 1) ^ ((crc & 1) ? 0xedb88320 : 0);
  }
  return ~crc;
}
const word = n => [n & 255, (n >>> 8) & 255];
const long = n => [...word(n), ...word(n >>> 16)];
function zip(partsByPath) {
  const parts = [], directory = [];
  let offset = 0;
  for (const [path,xml] of Object.entries(partsByPath)) {
    const name = encoder.encode(path);
    const data = encoder.encode(xml);
    const info = [...word(20), ...long(0), ...word(0), ...word(33), ...long(crc32(data)),
      ...long(data.length), ...long(data.length), ...word(name.length), ...word(0)];
    const header = new Uint8Array([...long(0x04034b50), ...info, ...name]);
    parts.push(header,data);
    directory.push(...long(0x02014b50), ...word(20), ...info, ...long(0), ...word(0),
      ...long(0), ...long(offset), ...name);
    offset += header.length + data.length;
  }
  const count = parts.length / 2;
  const end = [...long(0x06054b50), ...long(0), ...word(count), ...word(count),
    ...long(directory.length), ...long(offset), ...word(0)];
  return new Blob([...parts, new Uint8Array(directory), new Uint8Array(end)]);
}
export const localTime = ms => new Date(ms+19800000).toISOString().slice(0,19).replace("T"," ");
function xml(value){
  return String(value ?? "").replace(/[\x00-\x08\x0b\x0c\x0e-\x1f\ufffe\uffff]/g,"")
    .replace(/_x[0-9a-f]{4}_/gi,x=>"_x005F_"+x.slice(1))
    .replaceAll("&","&amp;").replaceAll("<","&lt;").replaceAll(">","&gt;");
}
export function register(records){
  const rows=[["Member ID","Name","WhatsApp","Status","Registered (Sri Lanka)","Deleted (Sri Lanka)","Google Form"]];
  for(const m of records){
    const p=JSON.parse(m.source);
    rows.push(["SWP-F"+String(m.id).padStart(3,"0"),m.name,p.deletedPhone||m.phone,
      p.deletedAt?"Deleted from system":"Active",localTime(m.joined),
      p.deletedAt?localTime(p.deletedAt):"",p.deletionAlert||""]);
  }
  // Inline strings keep phone numbers intact and prevent user data from becoming formulas.
  const data=rows.map((row,i)=>'<row r="'+(i+1)+'">'+row.map((v,j)=>
    '<c r="'+String.fromCharCode(65+j)+(i+1)+'" t="inlineStr"><is><t xml:space="preserve">'+xml(v)+'</t></is></c>').join("")+'</row>').join("");
  const ns="http://schemas.openxmlformats.org/";
  const rel=ns+"officeDocument/2006/relationships";
  const main=ns+"spreadsheetml/2006/main";
  const relationship=(type,target)=>'<Relationships xmlns="'+ns+'package/2006/relationships"><Relationship Id="rId1" Type="'+rel+'/'+type+'" Target="'+target+'"/></Relationships>';
  const mime="application/vnd.openxmlformats-officedocument.spreadsheetml.";
  return zip({
    "[Content_Types].xml":'<Types xmlns="'+ns+'package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="'+mime+'sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="'+mime+'worksheet+xml"/></Types>',
    "_rels/.rels":relationship("officeDocument","xl/workbook.xml"),
    "xl/workbook.xml":'<workbook xmlns="'+main+'" xmlns:r="'+rel+'"><sheets><sheet name="Golden Pass" sheetId="1" r:id="rId1"/></sheets></workbook>',
    "xl/_rels/workbook.xml.rels":relationship("worksheet","worksheets/sheet1.xml"),
    "xl/worksheets/sheet1.xml":'<worksheet xmlns="'+main+'"><sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" state="frozen"/></sheetView></sheetViews><cols><col min="1" max="7" width="28" customWidth="1"/></cols><sheetData>'+data+'</sheetData><autoFilter ref="A1:G'+rows.length+'"/></worksheet>'
  });
}
