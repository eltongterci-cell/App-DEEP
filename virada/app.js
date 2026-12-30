'use strict';
let eu = guarda.ler('entrada'), st = null, rasc = guarda.ler('rascunho') || {}, passo = 'inicio', espera = null, insc = null, pix = null, voltas = 0, telaAtual = '';
if (location.search) history.replaceState(null, '', location.pathname); // volta do InfinitePay
const PASSOS = ['inicio', 'nome', 'carne', 'refri', 'confirma', 'pagar'];
$$('[data-info]').forEach(x => x.append($('#t-info').content.cloneNode(true)));
mascaraTel($('#telefone'));

const salvar = () => guarda.gravar('rascunho', rasc);
const quem = () => ({ p_nome: eu.nome || rasc.nome || '', p_telefone: eu.telefone });
const refri = () => rasc.refri === 'Outro' ? rasc.outro : rasc.refri;
function toast(t) { const e = $('#toast'); e.textContent = t; e.hidden = false; clearTimeout(toast.t); toast.t = setTimeout(() => e.hidden = true, 4000); }
function erro(id, m) { const e = $(id); e.textContent = m || ''; e.hidden = !m; if (m) e.scrollIntoView({ block: 'center' }); }

/* ---------- entrada ---------- */
$('#form-porta').addEventListener('input', () => erro('#porta-erro'));
$('#form-porta').addEventListener('submit', ev => {
  ev.preventDefault(); const tel = $('#telefone').value; erro('#porta-erro');
  if (!telOk(tel)) { erro('#porta-erro', 'Escreva seu WhatsApp com DDD. Exemplo: (27) 99999-9999.'); return $('#telefone').focus({ preventScroll: true }); }
  ocupado($('#porta-btn'), async () => { const r = await rpc('virada_entrar', { p_telefone: tel }); if (!r.ok) return erro('#porta-erro', r.msg); document.activeElement?.blur(); await entrou(r); });
});
async function entrou(r) {
  eu = { nome: r.nome, telefone: r.telefone }; guarda.gravar('entrada', eu);
  if (rasc.tel !== eu.telefone) rasc = { tel: eu.telefone };
  insc = r.inscricao; espera = r.espera; if (insc) { rasc = { tel: eu.telefone }; salvar(); }
  if (!rasc.nome && eu.nome) rasc.nome = eu.nome;
  await atualizar(true); $('#porta').hidden = true; $('#dentro').hidden = false; document.body.classList.add('com-login');
  passo = !insc && rasc.token && rasc.carne ? 'pagar' : 'inicio'; if (passo === 'pagar') prepararPagamento();
  history.replaceState({ passo }, ''); desenhar(true);
}
function sair(msg) {
  eu = insc = espera = null; rasc = {}; passo = 'inicio'; guarda.gravar('entrada', null); guarda.gravar('rascunho', null);
  $('#form-porta').reset(); $('#dentro').hidden = true; $('#barra').hidden = true; $('#porta').hidden = false; document.body.classList.remove('com-login'); erro('#porta-erro', msg); telaAtual = ''; if (!msg) scrollTo(0, 0);
}
$('#trocar').onclick = () => sair();
async function revalidar() {
  if (!eu) return; const t = eu.telefone, r = await rpc('virada_entrar', quem());
  if (!eu || eu.telefone !== t) return;
  if (r.erro === 'fora') return sair(r.msg);
  if (r.ok) { insc = r.inscricao; espera = r.espera; desenhar(); }
}

/* ---------- telas ---------- */
async function atualizar(quieto) { const r = await rpc('virada_publico'); if (r.ok) st = r; if (!quieto) desenhar(); }
function qualTela() {
  if (insc) return 'pronto';
  if (!st) return 'erro';
  if (passo === 'pagar') return 'pagar';
  if (st.vagas === 0 || (st.reservada && espera !== 'chamado')) return 'espera';
  return st.aberto ? passo : 'breve';
}
function ir(p, trocar) { passo = p; history[trocar ? 'replaceState' : 'pushState']({ passo }, ''); if (p === 'pagar') prepararPagamento(); desenhar(true); }
window.addEventListener('popstate', e => { if (!eu || insc) return; const p = e.state?.passo; passo = PASSOS.includes(p) && (p !== 'pagar' || rasc.token) ? p : 'inicio'; desenhar(true); });
$('#voltar').onclick = () => ir(PASSOS[Math.max(0, PASSOS.indexOf(passo) - 1)], true);
$$('[data-ir]').forEach(b => b.onclick = () => ir(b.dataset.ir));

function desenhar(topo) {
  if (!eu || $('#dentro').hidden) return;
  $('#ola').textContent = rasc.nome || insc ? `Olá, ${(insc?.nome || rasc.nome).split(' ')[0]}!` : 'Olá!';
  const t = qualTela(), mudou = t !== telaAtual; telaAtual = t;
  $$('[data-tela]').forEach(s => s.hidden = s.dataset.tela !== t);
  const n = PASSOS.indexOf(t); $('#progresso').hidden = n < 1;
  if (n > 0) { $('#prog-txt').textContent = `Passo ${n} de 5`; $('#prog-barra').style.width = n * 20 + '%'; }
  if (st) {
    $('[data-vagas]').textContent = st.vagas; $('[data-vagas-rot]').innerHTML = st.vagas === 1 ? 'vaga<br>disponível' : 'vagas<br>disponíveis';
    $('[data-ocupadas]').style.width = Math.min(100, st.inscritos / st.capacidade * 100) + '%';
    $('[data-inscritos]').textContent = `${st.inscritos} ${st.inscritos === 1 ? 'inscrito' : 'inscritos'} de 60`;
    $$('[data-contato]').forEach(c => { c.hidden = !st.contato; if (st.contato) c.href = `https://wa.me/55${st.contato}?text=` + encodeURIComponent('Olá! Tenho uma dúvida sobre a Virada com o DEEP 2027.'); });
  }
  if (t === 'nome' && mudou) $('#nome').value = rasc.nome || '';
  if (t === 'carne') desenharCarnes();
  if (t === 'refri') desenharRefris();
  if (t === 'confirma') { if (!nomeOk(rasc.nome || '')) return ir('nome', true); $('#r-nome').textContent = rasc.nome; if (!rasc.carne) return ir('carne', true); if (!refri()) return ir('refri', true); $('#r-carne').textContent = CARNES[rasc.carne]; $('#r-refri').textContent = refri(); }
  if (t === 'pagar') desenharPagar();
  if (t === 'pronto') comprovante();
  if (t === 'espera') {
    const lotado = st.vagas === 0; $('#e-titulo').textContent = lotado ? 'INSCRIÇÕES ENCERRADAS!' : 'Vaga da lista de espera';
    $('#e-texto').textContent = lotado ? 'Todas as 60 vagas do Virada com o DEEP 2027 foram preenchidas.' : 'A vaga liberada está reservada para quem a liderança chamar da lista de espera.';
    $('#e-ok').hidden = !espera;
  }
  const bt = { inicio: espera === 'chamado' ? 'Garantir minha vaga' : 'Fazer minha inscrição', nome: 'Continuar', refri: rasc.refri === 'Outro' ? 'Continuar' : '', confirma: 'Estou ciente, ir para o pagamento', pagar: rasc.acessou ? 'Já paguei, garantir minha vaga' : '', espera: espera ? '' : 'Entrar na lista de espera', erro: 'Tentar de novo' }[t] || '';
  const b = $('#principal'); if (b.textContent !== bt) b.textContent = bt; $('#barra').hidden = !bt;
  if (topo || mudou) scrollTo(0, matchMedia('(min-width:900px)').matches ? 0 : 0);
}
$('#principal').onclick = e => ocupado(e.currentTarget, async () => {
  const t = telaAtual;
  if (t === 'inicio') return ir('nome');
  if (t === 'nome') { const n = $('#nome').value.trim().replace(/\s+/g, ' '); if (!nomeOk(n)) { erro('#nome-erro', 'Escreva seu nome e sobrenome.'); return $('#nome').focus({ preventScroll: true }); } rasc.nome = n; salvar(); $('#nome').blur(); return ir(rasc.carne ? (refri() ? 'confirma' : 'refri') : 'carne'); }
  if (t === 'refri') { const o = $('#outro').value.trim(); if (o.length < 2) { erro('#outro-erro', 'Escreva qual refrigerante você vai levar.'); return $('#outro').focus(); } rasc.outro = o; salvar(); return ir('confirma'); }
  if (t === 'confirma') return iniciar();
  if (t === 'pagar') return finalizar();
  if (t === 'espera') return entrarEspera();
  if (t === 'erro') return atualizar();
});

/* ---------- escolhas: um toque já avança ---------- */
const opcao = (v, nome, sel, nota = '', off) => `<button type="button" class="escolha" data-v="${v}" aria-pressed="${sel}" ${off ? 'disabled' : ''}>${nome}${nota ? `<small>${nota}</small>` : ''}</button>`;
function trocarHtml(el, h) { if (el.dataset.h !== h) { el.dataset.h = h; el.innerHTML = h; } }
function desenharCarnes() {
  if (rasc.carne && !st.carnes[rasc.carne].livre) { erro('#carne-erro', `${CARNES[rasc.carne]} esgotou. Escolha outra opção.`); rasc.carne = null; salvar(); }
  if (!Object.values(st.carnes).some(c => c.livre)) { const m = 'No momento, todas as opções de carne esgotaram. Fale com a liderança: Eltinho e Day.', e = $('#carne-erro'); e.textContent = m; e.hidden = false; }
  trocarHtml($('#op-carne'), Object.entries(CARNES).map(([k, n]) => { const c = st.carnes[k]; return opcao(k, n, rasc.carne === k, !c.livre ? 'Esgotado' : c.restam != null && c.restam <= 5 ? (c.restam === 1 ? 'Resta 1' : `Restam ${c.restam}`) : '', !c.livre); }).join(''));
}
function desenharRefris() { trocarHtml($('#op-refri'), [...REFRIS, 'Outro'].map(r => opcao(r, r, rasc.refri === r)).join('')); $('#c-outro').hidden = rasc.refri !== 'Outro'; if (rasc.refri === 'Outro' && !$('#outro').value) $('#outro').value = rasc.outro || ''; }
$('#op-carne').onclick = e => { const v = e.target.closest('.escolha')?.dataset.v; if (!v) return; rasc.carne = v; salvar(); erro('#carne-erro'); ir(refri() ? 'confirma' : 'refri'); };
$('#op-refri').onclick = e => { const v = e.target.closest('.escolha')?.dataset.v; if (!v) return; rasc.refri = v; salvar(); if (v !== 'Outro') return ir('confirma'); desenhar(); $('#outro').focus(); $('#c-outro').scrollIntoView({ block: 'center' }); };
$('#nome').addEventListener('input', () => erro('#nome-erro'));
$('#nome').addEventListener('keydown', e => { if (e.key === 'Enter') $('#principal').click(); });
$('#outro').addEventListener('input', () => erro('#outro-erro'));
$('#outro').addEventListener('keydown', e => { if (e.key === 'Enter') $('#principal').click(); });

async function iniciar() {
  erro('#confirma-erro');
  const r = await rpc('virada_iniciar', { p: { nome: rasc.nome, telefone: eu.telefone, carne: rasc.carne, refrigerante: rasc.refri, refrigerante_outro: rasc.outro || '', ciente_carne: true, ciente_refri: true, ciente_valor: true, anterior: rasc.token || rasc.anterior || null } });
  if (!r.ok) {
    if (r.erro === 'fora') return sair(r.msg);
    if (r.erro === 'carne_esgotada') { await atualizar(true); ir('carne', true); return; }
    if (r.erro !== 'rede') { await revalidar(); await atualizar(); }
    if (telaAtual === 'confirma') erro('#confirma-erro', r.msg); return;
  }
  rasc.token = r.token; rasc.acessou = r.acessou; salvar(); ir('pagar');
}

/* ---------- pagamento ---------- */
const carregarQr = () => window.qrcode ? Promise.resolve() : new Promise(ok => { const s = document.createElement('script'); s.src = 'qrcode.js?v=11'; s.onload = ok; s.onerror = () => { s.remove(); ok(); }; document.head.append(s); });
async function prepararPagamento() {
  const t = rasc.token; erro('#p-erro'); carregarQr(); // QR pronto antes do toque
  let r; for (let n = 0; n < 4; n++) { r = await rpc('virada_pix', { p_token: t }); if (rasc.token !== t) return; if (r.erro !== 'rede') break; await new Promise(x => setTimeout(x, 1200)); }
  if (r.erro === 'etapa') return expirou();
  pix = r.ok && r.chave ? r : null; desenhar();
}
function desenharPagar() { $('#pix').hidden = !pix; $('#p-dica').hidden = !!rasc.acessou; prazo(); }
/* O código vale 20 minutos no app. Não prende vaga nem bloqueia ninguém; quem já pagou finaliza mesmo depois. */
const PRAZO = 20 * 60e3;
function codigo() {
  if (!rasc.pixAte || Date.now() >= rasc.pixAte) { rasc.pixId = 'VIRADA' + eu.telefone + String(Math.floor(Math.random() * 9000) + 1000); rasc.pixAte = Date.now() + PRAZO; salvar(); }
  return pixCodigo(pix.chave, pix.valor, rasc.pixId);
}
function prazo() {
  const p = $('#pix-prazo'), f = (rasc.pixAte || 0) - Date.now(), usado = !!(pix && rasc.pixAte); p.hidden = !usado; if (!usado) return;
  const venceu = f <= 0; let t = `Código válido por ${Math.floor(f / 60e3)}:${String(Math.floor(f / 1e3) % 60).padStart(2, '0')}`;
  if (venceu) { $('#pix-area').hidden = true; $('#pix-agora').hidden = true; t = 'O código venceu. Se já pagou, toque em Já paguei. Se não, copie um novo.'; $('#pix-copiar').textContent = 'Copiar novo código Pix'; $('#pix-copiar').classList.remove('claro'); $('#pix-qr').hidden = false; }
  if (p.textContent !== t) p.textContent = t;
}
setInterval(() => { if (telaAtual === 'pagar' && !document.hidden) prazo(); }, 1000);
function acessou() { rasc.acessou = true; salvar(); rpc('virada_pagamento_aberto', { p_token: rasc.token }); desenhar(); }
function expirou() { rasc = { tel: rasc.tel, nome: rasc.nome, carne: rasc.carne, refri: rasc.refri, outro: rasc.outro }; salvar(); ir('confirma', true); erro('#confirma-erro', 'O tempo passou. Confirme de novo para continuar.'); }
$('#pix-copiar').onclick = async () => {
  const cod = codigo(); let ok = true;
  try { await navigator.clipboard.writeText(cod); }
  catch { const t = document.createElement('textarea'); t.value = cod; document.body.append(t); t.select(); ok = document.execCommand('copy'); t.remove(); }
  if (!ok) return toast('Não consegui copiar. Use o QR Code.');
  $('#pix-copiar').textContent = 'Copiar de novo'; $('#pix-copiar').classList.add('claro'); $('#pix-agora').hidden = false; acessou();
};
$('#pix-qr').onclick = e => ocupado(e.currentTarget, async () => {
  await carregarQr(); if (!window.qrcode) return toast('Não consegui gerar o QR Code. Copie o código Pix.');
  const q = qrcode(0, 'M'); q.addData(codigo()); q.make(); const a = $('#pix-area'); a.innerHTML = q.createSvgTag({ cellSize: 6, margin: 6, scalable: true });
  a.setAttribute('role', 'img'); a.setAttribute('aria-label', 'QR Code do Pix de R$ 7,00'); a.hidden = false; $('#pix-qr').hidden = true; acessou(); a.scrollIntoView({ block: 'center' });
});
$('#p-link').onclick = e => ocupado(e.currentTarget, async () => {
  erro('#p-erro'); const w = open('', '_blank'); // abre já no toque, senão o celular bloqueia
  const r = await chamar(VIRADA.cobranca, { p_token: rasc.token });
  if (!r.ok) { w?.close(); return r.erro === 'etapa' ? expirou() : erro('#p-erro', r.msg); }
  acessou(); if (w) { w.opener = null; w.location.href = r.link; } else setTimeout(() => location.href = r.link, 300);
});
async function finalizar() {
  erro('#p-erro'); const fim = () => rpc('virada_finalizar', { p_token: rasc.token });
  let r = await fim(); if (r.erro === 'rede') { await new Promise(x => setTimeout(x, 1200)); r = await fim(); } // repetir é seguro: não duplica
  if (r.erro === 'pagamento') { const m = await rpc('virada_pagamento_aberto', { p_token: rasc.token }); r = m.ok ? await fim() : { erro: 'rede', msg: m.msg || r.msg }; }
  if (r.ok) { insc = r.inscricao; espera = null; rasc = { tel: eu.telefone }; salvar(); passo = 'inicio'; history.replaceState({ passo }, ''); desenhar(true); $('#s-titulo').focus({ preventScroll: true }); return atualizar(); }
  if (r.erro === 'etapa') return expirou();
  erro('#p-erro', r.msg); const p = $('#p-erro'), mais = h => p.insertAdjacentHTML('beforeend', h);
  if (r.erro === 'carne_esgotada') mais('<p>Você não precisa pagar de novo.</p><button type="button" class="btn claro" data-acao="carne">Escolher outra carne</button>');
  if (['lotado', 'reservada', 'duplicado', 'fora'].includes(r.erro)) mais('<p>Se você já pagou, fale com a liderança: Eltinho e Day.</p>');
  if (['lotado', 'reservada'].includes(r.erro)) mais('<button type="button" class="btn claro" data-acao="espera">Ir para a lista de espera</button>');
  p.scrollIntoView({ block: 'center' }); if (r.erro !== 'rede') atualizar(true);
}
$('#p-erro').addEventListener('click', e => { const a = e.target.dataset.acao; if (!a) return; if (a === 'carne') { rasc.carne = null; salvar(); } else { rasc.anterior = rasc.token; rasc.token = null; salvar(); } ir(a === 'carne' ? 'carne' : 'inicio', true); });

/* ---------- pronto ---------- */
function comprovante() {
  const i = insc;
  $('#s-pago').innerHTML = i.pago ? '<strong>Pagamento confirmado.</strong> Está tudo certo!' : '<strong>Sua vaga está garantida.</strong> A liderança vai conferir o pagamento, e o aviso aparece aqui.';
  trocarHtml($('#s-dados'), [['Nome', i.nome], ['Telefone', telFmt(i.telefone)], ['Data', EVENTO.data], ['Leve 500 g de', CARNES[i.carne]], ['Leve 1 refrigerante', i.refrigerante], ['Contribuição obrigatória', 'R$ 7,00 no Pix ou R$ 7,23 no cartão']].map(([k, v]) => `<li><div><small>${k}</small><strong>${esc(v)}</strong></div></li>`).join(''));
  const t = `*${EVENTO.nome}*\nInscrição realizada!\n\n*Nome:* ${i.nome}\n*Telefone:* ${telFmt(i.telefone)}\n*Data:* ${EVENTO.data}\n\n*Vou levar:*\n- 500 g de ${CARNES[i.carne].toLowerCase()}\n- 1 refrigerante: ${i.refrigerante}\n- Contribuição obrigatória: R$ 7,00 no Pix ou R$ 7,23 no cartão\n\nApós o culto na Fonte de Vida, seguimos em comboio até o local.`;
  $('#s-zap').href = 'https://wa.me/?text=' + encodeURIComponent(t);
  const a = $('#s-cal');
  if (/iPhone|iPad|iPod|Macintosh/.test(navigator.userAgent)) a.href = 'evento.ics';
  else { a.target = '_blank'; a.rel = 'noopener'; a.href = 'https://calendar.google.com/calendar/render?action=TEMPLATE&text=' + encodeURIComponent('Virada com o DEEP 2027') + '&dates=20261231/20270102&details=' + encodeURIComponent('Após o culto na Fonte de Vida, seguimos em comboio até o local.\nLevar: 500 g da carne escolhida e 1 refrigerante.\nContribuição: R$ 7,00 no Pix ou R$ 7,23 no cartão.'); }
}
async function entrarEspera() {
  erro('#e-erro'); const r = await rpc('virada_espera_entrar', quem());
  if (!r.ok) { if (r.erro !== 'rede') { await revalidar(); await atualizar(); } if (telaAtual === 'espera' && !espera) erro('#e-erro', r.msg); return; }
  espera = 'aguardando'; desenhar(); toast(`Pronto! Sua posição na lista: ${r.posicao}.`);
}
let certeza = 0;
$('#c-btn').onclick = e => ocupado(e.currentTarget, async () => {
  erro('#c-erro'); const b = $('#c-btn');
  if (Date.now() - certeza > 8000) { certeza = Date.now(); b.textContent = 'Toque de novo para confirmar'; setTimeout(() => b.textContent = 'Cancelar minha inscrição', 8000); return; }
  certeza = 0; const r = await rpc('virada_desistir', quem()); if (!r.ok) return erro('#c-erro', r.msg);
  insc = null; passo = 'inicio'; $('#cancelar').open = false; await atualizar(true); desenhar(true); toast('Inscrição cancelada. Sua vaga foi liberada.');
});

/* ---------- início ---------- */
(async () => {
  if (!eu) return; $('#telefone').value = telFmt(eu.telefone);
  await ocupado($('#porta-btn'), async () => { const r = await rpc('virada_entrar', quem()); if (r.ok) await entrou(r); else if (r.erro === 'fora') sair(r.msg); else erro('#porta-erro', r.msg); });
})();
setInterval(() => { if (eu && !document.hidden && $('#porta').hidden) { atualizar(); if (++voltas % 5 === 0) revalidar(); } }, 6000);
document.addEventListener('visibilitychange', () => { if (!document.hidden && eu && $('#porta').hidden) { revalidar(); atualizar(); } });
