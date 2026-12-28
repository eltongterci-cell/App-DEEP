'use strict';
/* Lê a lista de convidados: texto colado, Excel/CSV, contatos (.vcf) ou agenda do celular */
function arrumarTel(v) {
  let d = String(v || '').replace(/\D/g, ''), aj = false;
  if (d.startsWith('0')) { d = d.replace(/^0+/, ''); if (d.length > 11 && !d.startsWith('55')) d = d.slice(-11); }
  if (d.length >= 12 && d.startsWith('55')) d = d.slice(2);
  if (d.length === 10 && /[6-9]/.test(d[2])) { d = d.slice(0, 2) + '9' + d.slice(2); aj = true; }
  if (d.length === 8 && /[6-9]/.test(d[0])) { d = '279' + d; aj = true; }
  if (d.length === 9 && d[0] === '9') { d = '27' + d; aj = true; }
  return telOk(d) && d.length === 11 ? { tel: d, aj } : null;
}
const arrumarNome = s => String(s || '').replace(/^\s*\d{1,3}\s*[.)\-–ºª]+\s*/, '').replace(/[;,|\t:_"~*]+/g, ' ').replace(/^[\s\-–•.()]+|[\s\-–•.(+)]+$/g, '').replace(/\s+/g, ' ').trim().slice(0, 80);
const nomeServe = n => (n.match(/\p{L}/gu) || []).length >= 2;
function juntar(pares) {
  const m = new Map(), ruins = [];
  for (const { nome, tels, bruto } of pares) {
    const n = arrumarNome(nome), t = tels.map(arrumarTel).find(Boolean);
    if (!t || !nomeServe(n)) { ruins.push(bruto || n || tels.join(' ')); continue; }
    m.set(t.tel, { nome: n, telefone: t.tel, ajustado: t.aj });
  }
  return { bons: [...m.values()], ruins };
}
function lerLista(txt) {
  const pares = []; let pendente = '';
  for (const l of String(txt).split(/\r?\n/)) {
    if (!l.trim()) continue;
    const m = [...l.matchAll(/(?:\+|\()?\d[\d\s().\-–+]{6,}\d/g)].sort((a, b) => b[0].replace(/\D/g, '').length - a[0].replace(/\D/g, '').length)[0];
    if (!m) { if (pendente) pares.push({ nome: pendente, tels: [], bruto: pendente }); pendente = /^\W*(nome|telefone|contato|lista)\b/i.test(l) ? '' : l.trim(); continue; }
    let nome = l.slice(0, m.index) + ' ' + l.slice(m.index + m[0].length);
    if (!nomeServe(arrumarNome(nome)) && pendente) { nome = pendente; pendente = ''; }
    else if (pendente) { pares.push({ nome: pendente, tels: [], bruto: pendente }); pendente = ''; }
    pares.push({ nome, tels: [m[0]], bruto: l.trim() });
  }
  if (pendente) pares.push({ nome: pendente, tels: [], bruto: pendente });
  return juntar(pares);
}
const lerContatos = c => juntar(c.map(x => ({ nome: (x.name || [])[0] || '', tels: x.tel || [] })));
function lerVcf(t) {
  t = t.replace(/=\r?\n/g, '').replace(/\r?\n[ \t]/g, '');
  const qp = s => { try { return decodeURIComponent(s.replace(/%/g, '%25').replace(/=([0-9A-F]{2})/gi, '%$1')); } catch { return s; } };
  return juntar(t.split(/BEGIN:VCARD/i).slice(1).map(c => { let nome = '', n2 = ''; const tels = [];
    for (const l of c.split(/\r?\n/)) { const m = l.match(/^(?:[\w-]+\.)?(FN|N|TEL)([^:]*):(.*)$/i); if (!m) continue; const v = /QUOTED-PRINTABLE/i.test(m[2]) ? qp(m[3]) : m[3], k = m[1].toUpperCase();
      if (k === 'FN') nome = v; else if (k === 'N') { const p = v.split(';'); n2 = [p[1], p[2], p[0]].filter(Boolean).join(' '); } else tels.push(v.replace(/^tel:/i, '')); }
    return { nome: nome || n2, tels }; }));
}
async function lerArquivo(f) {
  if (/\.xlsx$/i.test(f.name)) {
    await carregarExcelJS(); const wb = new ExcelJS.Workbook(); await wb.xlsx.load(await f.arrayBuffer()); const ls = [];
    wb.eachSheet(ws => ws.eachRow(r => { const v = []; r.eachCell(c => v.push(c.text)); ls.push(v.join('\t')); })); return lerLista(ls.join('\n'));
  }
  const b = await f.arrayBuffer(); let t; try { t = new TextDecoder('utf-8', { fatal: true }).decode(b); } catch { t = new TextDecoder('windows-1252').decode(b); }
  return /BEGIN:VCARD/i.test(t) ? lerVcf(t) : lerLista(t);
}
