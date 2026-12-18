/* Render only the approved agreement and the recorded acceptance. No external fonts,
   PDF services, uploaded document bytes, or strings injected into PDF syntax. */
const signedAgreementPDF = (() => {
  'use strict'
  const W=595, H=842, scale=3, inset=42, width=W-2*inset, limit=780
  const green='#103d39', ink='#173b36', amber='#89602e', muted='#536861'
  const sans='Arial,"Liberation Sans","Noto Sans","Noto Sans Sinhala","Noto Sans Tamil",sans-serif'
  const amount=n=>'LKR '+(n/100).toLocaleString('en-US',{minimumFractionDigits:2,maximumFractionDigits:2})
  function pdf(pages){
    const parts=[],offset=[0]
    let length=0
    function put(s){parts.push(s);length+=typeof s==='string'?s.length:s.byteLength}
    function obj(i,s){offset[i]=length;put(i+' 0 obj\n'+s+'\nendobj\n')}
    put('%PDF-1.4\n')
    obj(1,'<< /Type /Catalog /Pages 2 0 R >>')
    obj(2,'<< /Type /Pages /Count '+pages.length+' /Kids ['+pages.map((_,i)=>(3+3*i)+' 0 R').join(' ')+'] >>')
    pages.forEach((jpeg,index)=>{
      const id=3+index*3
      obj(id,'<< /Type /Page /Parent 2 0 R /MediaBox [0 0 '+W+' '+H+'] /Resources << /XObject << /Print '+(id+1)+' 0 R >> >> /Contents '+(id+2)+' 0 R >>')
      offset[id+1]=length
      put((id+1)+' 0 obj\n<< /Type /XObject /Subtype /Image /Width '+W*scale+' /Height '+H*scale+' /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length '+jpeg.length+' >>\nstream\n')
      put(jpeg);put('\nendstream\nendobj\n')
      const stream='q '+W+' 0 0 '+H+' 0 0 cm /Print Do Q\n'
      obj(id+2,'<< /Length '+stream.length+' >>\nstream\n'+stream+'endstream')
    })
    const start=length
    put('xref\n0 '+offset.length+'\n0000000000 65535 f \n')
    for(const pos of offset.slice(1))put(String(pos).padStart(10,'0')+' 00000 n \n')
    put('trailer\n<< /Size '+offset.length+' /Root 1 0 R >>\nstartxref\n'+start+'\n%%EOF\n')
    return new Blob(parts,{type:'application/pdf'})
  }
  function render(record){
    const {doc:d,acceptance:a,at,issued,digest,sample}=record
    const canvas=document.createElement('canvas'),pages=[]
    canvas.width=W*scale;canvas.height=H*scale
    const g=canvas.getContext('2d',{alpha:false})
    g.scale(scale,scale)
    const rect=(x,y,w,h,color)=>{g.fillStyle=color;g.fillRect(x,y,w,h)}
    const font=(n,bold=false,family=sans)=>{g.font=(bold?'bold ':'')+n+'px '+family}
    function text(s,x,y,n=10,color=ink,bold=false,align='left',family=sans){
      font(n,bold,family);g.fillStyle=color;g.textAlign=align;g.fillText(String(s),x,y)
    }
    function lines(s,space,n=10,bold=false){
      font(n,bold)
      const out=[]
      for(const para of String(s).replace(/\r\n?/g,'\n').split('\n')){
        let line=''
        for(const word of para.split(/(\s+)/u)){
          if(!word)continue
          if(g.measureText(line+word).width<=space){line+=word;continue}
          if(line.trim())out.push(line.trimEnd())
          line=word.trimStart()
          if(g.measureText(line).width>space){
            const pieces=typeof Intl.Segmenter==='function'?Array.from(new Intl.Segmenter().segment(line),i=>i.segment):Array.from(line)
            line=''
            for(const p of pieces){
              if(line&&g.measureText(line+p).width>space){out.push(line);line=''}
              line+=p
            }
          }
        }
        out.push(line.trimEnd())
      }
      return out
    }
    let y=0
    function finish(){
      rect(inset,794,width,.6,'#c9c5b4')
      text('serandib.enquiries@gmail.com    /    www.serandibweddingplanning.web.lk',inset,811,8,muted)
      text('PAGE   '+(pages.length+1),W-inset,811,8,amber,true,'right')
      const data=canvas.toDataURL('image/jpeg',0.96)
      if(!data.startsWith('data:image/jpeg;base64,'))throw Error('Unable to render PDF.')
      pages.push(Uint8Array.from(atob(data.split(',')[1]),ch=>ch.charCodeAt(0)))
    }
    function page(){
      if(y)finish()
      rect(0,0,W,H,'white')
      rect(inset,32,width,1.35,'#b2915e')
      text('Serandib',inset,61,23,green,false,'left','Georgia,serif')
      text('W E D D I N G   P L A N N I N G',inset,73,6.3,muted,true)
      text(sample?'TEST ONLY   /   NO AGREEMENT':'PRIVATE    /    SIGNED COPY',W-inset,54,8,amber,true,'right')
      text('Issued   '+d.issue,W-inset,70,9,muted,false,'right')
      y=pages.length?100:113
      text('Wedding service agreement'+(pages.length?'   /   continued':''),inset,y,pages.length?15:23,green,false,'left','Georgia,serif')
      y+=21
      for(const line of lines('Reference   '+d.id,width,9,true)){text(line,inset,y,9,amber,true);y+=14}
      y+=10
    }
    function room(h){if(y+h>limit)page()}
    function paragraph(s,n=10){
      for(const line of lines(s,width,n)){room(17);text(line,inset,y,n);y+=16}
      y+=8
    }
    function title(s){
      room(49);text(s,inset,y,10,green,true);y+=18
    }
    function charge(label,value,desc){
      room(48);text(label,inset,y,10,green,true);text(amount(value),W-inset,y,10,green,true,'right');y+=17;paragraph(desc)
    }
    function draw(paths,x,top){
      g.save();g.translate(x,top);g.scale(.65,.65);g.strokeStyle='#073044';g.lineWidth=1.6;g.lineCap=g.lineJoin='round'
      for(const p of paths){g.beginPath();g.moveTo(p[0],p[1]);for(let i=2;i<p.length;i+=2)g.lineTo(p[i],p[i+1]);g.stroke()}
      g.restore()
    }
    try{
      page()
      title('CLIENT'+(d.date?'     /     Wedding date   '+d.date:''))
      paragraph(d.client,11)
      charge('Agreed services',d.total-d.extra,d.service)
      if(d.extra||d.add)charge('Additional services',d.extra,d.add)
      room(52);rect(inset,y-10,width,32,'#edf3ef')
      text('Agreed total',inset+10,y+10,11,green,true);text(amount(d.total),W-inset-10,y+10,12,green,true,'right');y+=46
      paragraph('Serandib Wedding Planning will provide the services listed above. The client agrees to pay the total shown under the terms below. Both parties must approve changes and extra charges in writing before work proceeds.')
      title('Payment, changes, cancellation & refunds');paragraph(d.terms)
      const col=(width-24)/2,x2=inset+col+24, rep=lines(d.rep,col,9.5,true),client=lines(a.name,col,9.5,true)
      const h=14*Math.max(rep.length,client.length)
      room(h+201)
      rect(inset,y-4,width,.65,'#ba9b66')
      text('For Serandib Wedding Planning',inset,y+16,10,green,true);text('Accepted electronically by the client',x2,y+16,10,green,true)
      draw(d.sig,inset+2,y+25);draw(a.sig,x2+2,y+25)
      for(const x of [inset,x2])rect(x,y+90,col,.6,'#becac4')
      for(const [i,line] of rep.entries())text(line,inset,y+106+i*14,9.5,ink,true)
      for(const [i,line] of client.entries())text(line,x2,y+106+i*14,9.5,ink,true)
      y+=h+108
      text('Authorised   '+d.issue,inset,y,9,muted);text('NIC   '+a.nic+'    /    Signed   '+a.date,x2,y,9,muted)
      text('I am the named client. I accept these services, charges and terms and agree to sign electronically.',inset,y+23,9,ink)
      text('Sri Lanka time    /    Issued   '+issued+'    /    Accepted   '+at,inset,y+45,8.5,muted)
      text(sample?'SAMPLE ONLY   /   No client has signed.':'Record SHA-256   '+digest,inset,y+61,8,muted)
      finish()
      return pdf(pages)
    }finally{canvas.width=canvas.height=1}
  }
  function download(record,anchor){
    const file=render(record)
    const name=record.doc.id.replace(/[^a-zA-Z0-9_-]+/g,'-').slice(0,50)
    if(anchor.href.startsWith('blob:'))URL.revokeObjectURL(anchor.href)
    anchor.href=URL.createObjectURL(file)
    anchor.download=record.sample?'Serandib-QA-TEST-ONLY.pdf':'Serandib-Signed-'+name+'-'+record.digest.slice(0,10)+'.pdf'
    anchor.hidden=false
    anchor.click()
  }
  return {render,download}
})()
