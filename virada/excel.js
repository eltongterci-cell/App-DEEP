'use strict';
function carregarExcelJS() { return window.ExcelJS ? Promise.resolve() : new Promise((ok, no) => { const s = document.createElement('script'); s.src = 'exceljs.min.js'; s.onload = ok; s.onerror = no; document.head.append(s); }); }
async function gerarExcel(d) {
  await carregarExcelJS();
  const PRETO = 'FF14100D', LAR = 'FFFF6A13', BR = 'FFFFFFFF', CLARO = 'FFFFF3EA', TXT = 'FF2A211B', LIN = 'FFE6DAD0';
  const fill = c => ({ type: 'pattern', pattern: 'solid', fgColor: { argb: c } }), fina = { style: 'thin', color: { argb: LIN } }, borda = { top: fina, left: fina, bottom: fina, right: fina };
  const hora = s => new Date(new Date(s).getTime() - 3 * 3600e3); // horário de Brasília
  const wb = new ExcelJS.Workbook(); wb.creator = 'DEEP'; wb.created = new Date();
  const emitido = 'Gerado em ' + new Date().toLocaleString('pt-BR', { timeZone: 'America/Sao_Paulo', dateStyle: 'short', timeStyle: 'short' });
  const folha = (nome, cor, orient) => wb.addWorksheet(nome, { properties: { tabColor: { argb: cor } }, views: [{ showGridLines: false }],
    pageSetup: { paperSize: 9, orientation: orient, fitToPage: true, fitToWidth: 1, fitToHeight: 0, horizontalCentered: true, margins: { left: .4, right: .4, top: .5, bottom: .6, header: .3, footer: .3 } },
    headerFooter: { oddFooter: '&L&8Virada com o DEEP 2027&R&8Página &P de &N' } });
  function topo(ws, n, sub) {
    const faixa = (r, v, h, f, bg) => { ws.mergeCells(r, 1, r, n); const c = ws.getCell(r, 1); c.value = v; c.font = { name: 'Calibri', ...f }; c.alignment = { horizontal: 'center', vertical: 'middle' }; c.fill = fill(bg); ws.getRow(r).height = h; };
    faixa(1, 'VIRADA COM O DEEP 2027', 40, { size: 22, bold: true, italic: true, color: { argb: LAR } }, PRETO);
    faixa(2, EVENTO.data, 21, { size: 11, color: { argb: BR } }, PRETO);
    faixa(3, sub, 21, { size: 11, bold: true, color: { argb: PRETO } }, LAR);
  }
  const cab = (ws, r, vals, c0 = 1) => { vals.forEach((v, k) => { const c = ws.getCell(r, c0 + k); c.value = v; c.font = { name: 'Calibri', size: 11, bold: true, color: { argb: BR } }; c.fill = fill(PRETO); c.alignment = { vertical: 'middle', horizontal: 'left', indent: 1 }; c.border = { bottom: { style: 'medium', color: { argb: LAR } } }; }); ws.getRow(r).height = 24; };

  /* Resumo */
  const s = folha('Resumo Geral', LAR, 'portrait'); [22, 14, 4, 26, 14].forEach((w, k) => s.getColumn(k + 1).width = w);
  topo(s, 5, 'RESUMO GERAL'); s.getRow(4).height = 10;
  const cartao = (r, c1, c2, rot, v, forte) => { s.mergeCells(r, c1, r, c2); s.mergeCells(r + 1, c1, r + 1, c2); const a = s.getCell(r, c1), b = s.getCell(r + 1, c1), bg = fill(forte ? LAR : CLARO), al = { horizontal: 'center', vertical: 'middle' };
    a.value = v; a.font = { name: 'Calibri', size: 28, bold: true, color: { argb: forte ? PRETO : LAR } }; b.value = rot; b.font = { name: 'Calibri', size: 11, bold: true, color: { argb: TXT } }; a.fill = b.fill = bg; a.alignment = b.alignment = al; s.getRow(r).height = 40; s.getRow(r + 1).height = 22; };
  cartao(5, 1, 2, 'Inscritos ativos', d.ativas.length, true); cartao(5, 4, 5, 'Vagas disponíveis', d.vagas); s.getRow(7).height = 10;
  cartao(8, 1, 2, 'Inscrições canceladas', d.canc.length); cartao(8, 4, 5, 'Pessoas na lista de espera', d.espera.length); s.getRow(10).height = 10;
  cartao(11, 1, 2, 'Pagamentos confirmados', d.pagos); cartao(11, 4, 5, 'Falta confirmar', d.ativas.length - d.pagos); s.getRow(13).height = 14;
  cab(s, 14, ['Carne', 'Quantidade']); cab(s, 14, ['Refrigerante', 'Quantidade'], 4);
  const cel = (r, c, v, num, neg) => { const x = s.getCell(r, c); x.value = v; x.font = { name: 'Calibri', size: 11, bold: !!neg, color: { argb: TXT } }; x.alignment = num ? { horizontal: 'center', vertical: 'middle' } : { horizontal: 'left', vertical: 'middle', indent: 1 }; x.border = borda; if (neg) x.fill = fill(CLARO); s.getRow(r).height = 20; };
  const bloco = (l, c) => { l.forEach(([n, q], k) => { cel(15 + k, c, n); cel(15 + k, c + 1, q, true); }); const f = 15 + l.length; cel(f, c, 'Total', false, true); cel(f, c + 1, { formula: `SUM(${s.getCell(15, c + 1).address}:${s.getCell(f - 1, c + 1).address})`, result: l.reduce((t, x) => t + x[1], 0) }, true, true); return f; };
  bloco(d.carnes.map(([k, n]) => [CARNES[k], n]), 1); const ult = bloco(d.refris, 4) + 2;
  s.mergeCells(ult, 1, ult, 5); const nt = s.getCell(ult, 1); nt.value = `Cada inscrito leva 500 g da carne escolhida e 1 refrigerante. ${emitido}.`; nt.font = { name: 'Calibri', size: 9, italic: true, color: { argb: 'FF7A6C61' } }; nt.alignment = { horizontal: 'center', wrapText: true }; s.getRow(ult).height = 28;

  /* Tabelas */
  function tabela(nome, sub, cor, cols, linhas, vazioTxt, orient) {
    const ws = folha(nome, cor, orient), n = cols.length; topo(ws, n, sub); cab(ws, 4, cols.map(c => c[0]));
    linhas.forEach((l, k) => { const row = ws.getRow(5 + k); row.height = 20; l.forEach((v, j) => { const c = row.getCell(j + 1); c.value = v; c.border = borda; c.font = { name: 'Calibri', size: 11, color: { argb: TXT } }; c.alignment = { vertical: 'middle', horizontal: typeof v === 'number' ? 'center' : 'left', indent: typeof v === 'number' ? 0 : 1 }; if (v instanceof Date) c.numFmt = 'dd/mm/yyyy hh:mm'; if (k % 2) c.fill = fill(CLARO); if (v === 'Cancelada') c.font = { name: 'Calibri', size: 11, bold: true, color: { argb: 'FFB3261E' } }; }); });
    if (!linhas.length) { ws.mergeCells(5, 1, 5, n); const c = ws.getCell(5, 1); c.value = vazioTxt; c.font = { name: 'Calibri', italic: true, color: { argb: 'FF7A6C61' } }; c.alignment = { horizontal: 'center', vertical: 'middle' }; ws.getRow(5).height = 26; }
    cols.forEach(([t, min], j) => ws.getColumn(j + 1).width = Math.min(48, Math.max(min, t.length + 6, ...linhas.map(l => l[j] instanceof Date ? 18 : String(l[j]).length + 4))));
    ws.views = [{ state: 'frozen', ySplit: 4, showGridLines: false }]; ws.autoFilter = { from: { row: 4, column: 1 }, to: { row: Math.max(4, 3 + linhas.length + 1), column: n } }; ws.pageSetup.printTitlesRow = '1:4';
  }
  tabela('Inscritos', `LISTA DE PARTICIPANTES: ${d.ativas.length} ${d.ativas.length === 1 ? 'ATIVO' : 'ATIVOS'}`, PRETO, [['Nº', 7], ['Nome completo', 28], ['Telefone', 19], ['Carne', 16], ['Refrigerante', 18], ['Data e hora da inscrição', 20], ['Situação', 14], ['Pagamento', 17]],
    [...d.ativas, ...d.canc].map((i, k) => [k + 1, i.nome, telFmt(i.telefone), CARNES[i.carne], i.refrigerante, hora(i.criada_em), i.situacao === 'ativa' ? 'Ativa' : 'Cancelada', i.pago_em ? 'Confirmado' : 'Falta confirmar']), 'Nenhuma inscrição até o momento.', 'landscape');
  tabela('Lista de Espera', `LISTA DE ESPERA: ${d.espera.length} ${d.espera.length === 1 ? 'PESSOA' : 'PESSOAS'}`, LAR, [['Nº', 7], ['Nome', 32], ['Telefone', 19], ['Data e hora de entrada', 22]],
    d.espera.map((e, k) => [k + 1, e.nome, telFmt(e.telefone), hora(e.criada_em)]), 'Ninguém na lista de espera.', 'portrait');
  return wb.xlsx.writeBuffer();
}
