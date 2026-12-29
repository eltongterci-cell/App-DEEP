'use strict';
const carregarJs = src => new Promise((ok, no) => { const s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = no; document.head.append(s); });
async function gerarPdf(d) {
  if (!window.jspdf) await carregarJs('jspdf.min.js');
  if (!window.jspdf.jsPDF.API.autoTable) await carregarJs('jspdf-tabela.min.js');
  const PRETO = [20, 16, 13], LAR = [255, 106, 19], CLARO = [255, 243, 234], TXT = [42, 33, 27], LIN = [230, 218, 208], CINZA = [110, 98, 88];
  const doc = new window.jspdf.jsPDF({ unit: 'mm', format: 'a4' }), W = 210, M = 12, L = W - 2 * M;
  const limpo = s => String(s ?? '').normalize('NFC').replace(/[^\u0020-\u007e\u00a0-\u00ff]/g, '').trim(); // a fonte do PDF não tem emoji
  const agora = new Date().toLocaleString('pt-BR', { timeZone: 'America/Sao_Paulo', dateStyle: 'short', timeStyle: 'short' });
  doc.setProperties({ title: 'Virada com o DEEP 2027', author: 'DEEP' });
  function topo(sub) {
    doc.setFillColor(...PRETO).rect(0, 0, W, 27, 'F'); doc.setFillColor(...LAR).rect(0, 27, W, 9, 'F');
    doc.setFont('helvetica', 'bolditalic').setFontSize(21).setTextColor(...LAR).text('VIRADA COM O DEEP 2027', W / 2, 13.5, { align: 'center' });
    doc.setFont('helvetica', 'normal').setFontSize(10.5).setTextColor(255).text(EVENTO.data, W / 2, 21, { align: 'center' });
    doc.setFont('helvetica', 'bold').setFontSize(11).setTextColor(...PRETO).text(sub, W / 2, 33, { align: 'center' });
  }
  const base = { theme: 'grid', margin: { top: 42, left: M, right: M, bottom: 16 }, rowPageBreak: 'avoid',
    styles: { font: 'helvetica', fontSize: 9.5, textColor: TXT, lineColor: LIN, lineWidth: .2, cellPadding: { top: 2.1, bottom: 2.1, left: 2.2, right: 2.2 }, valign: 'middle', overflow: 'linebreak' },
    headStyles: { fillColor: PRETO, textColor: 255, fontStyle: 'bold', lineColor: PRETO }, alternateRowStyles: { fillColor: CLARO }, footStyles: { fillColor: CLARO, textColor: TXT, fontStyle: 'bold' } };

  /* Resumo */
  topo('RESUMO GERAL');
  const cx = [['Inscritos ativos', d.ativas.length, 1], ['Vagas disponíveis', d.vagas], ['Pagamentos confirmados', d.pagos], ['Falta confirmar', d.ativas.length - d.pagos], ['Inscrições canceladas', d.canc.length], ['Na lista de espera', d.espera.length]], cw = (L - 8) / 3;
  cx.forEach(([r, v, f], i) => { const x = M + (i % 3) * (cw + 4), y = 43 + Math.floor(i / 3) * 29;
    doc.setFillColor(...(f ? LAR : CLARO)).roundedRect(x, y, cw, 25, 2.5, 2.5, 'F');
    doc.setFont('helvetica', 'bold').setFontSize(25).setTextColor(...(f ? PRETO : LAR)).text(String(v), x + cw / 2, y + 12.5, { align: 'center' });
    doc.setFontSize(9.5).setTextColor(...TXT).text(r, x + cw / 2, y + 20, { align: 'center' }); });
  const soma = l => l.reduce((t, x) => t + x[1], 0), meia = (L - 6) / 2, carnes = d.carnes.map(([k, n]) => [CARNES[k], n]);
  doc.autoTable({ ...base, startY: 105, margin: { ...base.margin, right: W - M - meia }, head: [['Carne', 'Pessoas', 'Total']], body: carnes.map(([n, q]) => [n, q, (q / 2).toLocaleString('pt-BR') + ' kg']), foot: [['Total', soma(carnes), (soma(carnes) / 2).toLocaleString('pt-BR') + ' kg'].map((v, k) => ({ content: String(v), styles: { halign: k ? 'center' : 'left' } }))], columnStyles: { 1: { halign: 'center' }, 2: { halign: 'center' } } });
  doc.autoTable({ ...base, startY: 105, margin: { ...base.margin, left: M + meia + 6 }, head: [['Refrigerante', 'Quantidade']], body: d.refris.map(([n, q]) => [limpo(n), q]), foot: [['Total', { content: String(soma(d.refris)), styles: { halign: 'center' } }]], showFoot: 'lastPage', columnStyles: { 1: { halign: 'center' } } });

  /* Listas */
  function tabela(sub, head, linhas, vazio, col) {
    doc.addPage(); doc.autoTable({ ...base, startY: 42, head: [head], body: linhas.length ? linhas : [[{ content: vazio, colSpan: head.length, styles: { halign: 'center', textColor: CINZA } }]], columnStyles: col, willDrawPage: () => topo(sub),
      didParseCell: c => { if (c.section !== 'body') return; if (c.cell.raw === 'Pago') Object.assign(c.cell.styles, { textColor: [20, 110, 50], fontStyle: 'bold' }); if (c.cell.raw === 'Cancelada') Object.assign(c.cell.styles, { textColor: [179, 38, 30], fontStyle: 'bold' }); } });
  }
  const alfa = [...d.ativas].sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'));
  tabela(`LISTA DE PARTICIPANTES: ${alfa.length} ${alfa.length === 1 ? 'INSCRITO' : 'INSCRITOS'}`, ['Nº', 'Nome completo', 'Telefone', 'Carne', 'Refrigerante', 'Inscrição', 'Pagamento'],
    [...alfa, ...d.canc].map((i, n) => [n + 1, limpo(i.nome), telFmt(i.telefone), CARNES[i.carne].replace('Carne bovina', 'Bovina'), limpo(i.refrigerante), quando(i.criada_em).replace(/\/\d{4},? /, ' às '), i.situacao === 'cancelada' ? 'Cancelada' : i.pago_em ? 'Pago' : 'Falta confirmar']), 'Nenhuma inscrição até o momento.',
    { 0: { cellWidth: 9, halign: 'center' }, 2: { cellWidth: 30 }, 3: { cellWidth: 18 }, 4: { cellWidth: 26 }, 5: { cellWidth: 25 }, 6: { cellWidth: 27 } });
  if (d.espera.length) tabela(`LISTA DE ESPERA: ${d.espera.length} ${d.espera.length === 1 ? 'PESSOA' : 'PESSOAS'}`, ['Nº', 'Nome', 'Telefone', 'Entrou na lista em'], d.espera.map((e, n) => [n + 1, limpo(e.nome), telFmt(e.telefone), quando(e.criada_em).replace(', ', ' ')]), '', { 0: { cellWidth: 10, halign: 'center' }, 2: { cellWidth: 38 }, 3: { cellWidth: 42 } });
  const n = doc.getNumberOfPages();
  for (let p = 1; p <= n; p++) { doc.setPage(p); doc.setFont('helvetica', 'normal').setFontSize(8.5).setTextColor(...CINZA); doc.text('Gerado em ' + agora, M, 290); doc.text(`Página ${p} de ${n}`, W - M, 290, { align: 'right' }); }
  return doc.output('arraybuffer');
}
