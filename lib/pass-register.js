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
  const rows=[["Member ID","Name","WhatsApp","Registered (Sri Lanka)","Golden Pass code","Status"]];
  for(const m of records){
    const p=JSON.parse(m.source);
    // Never include tombstones, including deletions from older Studio versions.
    if(p.deletedAt!=null)continue;
    rows.push(["SWP-F"+String(m.id).padStart(3,"0"),m.name,m.phone,localTime(m.joined),m.coupon,m.used?"OFF":"ON"]);
  }
  // Inline strings keep phone numbers intact and prevent user data from becoming formulas.
  const data=rows.map((row,i)=>'<row r="'+(i+1)+'">'+row.map((v,j)=>
    '<c r="'+String.fromCharCode(65+j)+(i+1)+'" s="'+(i===0?2:j===4?1:0)+'" t="inlineStr"><is><t xml:space="preserve">'+xml(v)+'</t></is></c>').join("")+'</row>').join("");
  const ns="http://schemas.openxmlformats.org/";
  const rel=ns+"officeDocument/2006/relationships";
  const main=ns+"spreadsheetml/2006/main";
  const relationship=(type,target)=>'<Relationships xmlns="'+ns+'package/2006/relationships"><Relationship Id="rId1" Type="'+rel+'/'+type+'" Target="'+target+'"/></Relationships>';
  const mime="application/vnd.openxmlformats-officedocument.spreadsheetml.";
  return zip({
    "[Content_Types].xml":'<Types xmlns="'+ns+'package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="'+mime+'sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="'+mime+'worksheet+xml"/><Override PartName="/xl/styles.xml" ContentType="'+mime+'styles+xml"/></Types>',
    "_rels/.rels":relationship("officeDocument","xl/workbook.xml"),
    "xl/workbook.xml":'<workbook xmlns="'+main+'" xmlns:r="'+rel+'"><sheets><sheet name="Golden Pass" sheetId="1" r:id="rId1"/></sheets></workbook>',
    "xl/_rels/workbook.xml.rels":relationship("worksheet","worksheets/sheet1.xml")
      .replace('</Relationships>','<Relationship Id="rId2" Type="'+rel+'/styles" Target="styles.xml"/></Relationships>'),
    "xl/styles.xml":`<styleSheet xmlns="${main}">
      <fonts count="3"><font><sz val="11"/><name val="Calibri"/></font><font><b/><color rgb="FF513507"/></font><font><b/><color rgb="FFFFEDC5"/></font></fonts>
      <fills count="4"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill>
      <fill><patternFill patternType="solid"><fgColor rgb="FFF4D38F"/><bgColor indexed="64"/></patternFill></fill>
      <fill><patternFill patternType="solid"><fgColor rgb="FF073044"/><bgColor indexed="64"/></patternFill></fill></fills>
      <borders count="1"><border/></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>
      <cellXfs count="3"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>
      <xf numFmtId="0" fontId="1" fillId="2" borderId="0" xfId="0" applyFill="1" applyFont="1"/>
      <xf numFmtId="0" fontId="2" fillId="3" borderId="0" xfId="0" applyFill="1" applyFont="1"/></cellXfs>
      <cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>`,
    "xl/worksheets/sheet1.xml":'<worksheet xmlns="'+main+'"><sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" state="frozen"/></sheetView></sheetViews><cols><col min="1" max="4" width="28" customWidth="1"/><col min="5" max="5" width="34" customWidth="1"/><col min="6" max="6" width="14" customWidth="1"/></cols><sheetData>'+data+'</sheetData><autoFilter ref="A1:F'+rows.length+'"/></worksheet>'
  });
}
