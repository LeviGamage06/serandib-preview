// Populate the static template with literal string cells, never Excel formulas.
// Stored ZIP entries keep the attachment small without loading a third-party library.
(() => {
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
  function excel(fields) {
    const parts = [], directory = [];
    let offset = 0;
    for (const [path,xml] of Object.entries(window.enquiryTemplate)) {
      const name = encoder.encode(path);
      const data = encoder.encode(xml.replace(/FIELD_(\d+)_VALUE/g, (_,i) =>
        fields[i].replace(/[\x00-\x08\x0b\x0c\x0e-\x1f\ufffe\uffff]/g,'')
          .replace(/_x[0-9a-f]{4}_/gi, x => '_x005F_' + x.slice(1))
          .replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;')));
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
    return new File([...parts, new Uint8Array(directory), new Uint8Array(end)],
      'Serandib-enquiry-' + Date.now() + '.xlsx',
      {type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'});
  }
  const form = document.getElementById('consultation-form');
  form.addEventListener('formdata', ({formData}) => {
    if (!form.querySelector('[type=submit]').disabled || !formData.has('consent')) return;
    const names = ['names','email','phone','date','location','guests','language','service',
      'vision','shortlisted_venues','shortlist_link','consent'];
    const fields = names.map(key => String(formData.get(key) || ''));
    formData.append('attachment',excel([new Date().toISOString(), ...fields]));
  });
})();
