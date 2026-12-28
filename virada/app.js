'use strict';
let eu = guarda.ler('entrada'), st = null, rasc = guarda.ler('rascunho') || {}, etapa = 'form', espera = null, insc = null, pix = null, voltas = 0;
const form = $('#form');
if (location.search) history.replaceState(null, '', location.pathname + location.hash); // volta do InfinitePay
$('#op-refri').innerHTML = [...REFRIS, 'Outro'].map(r => `<label class="opcao"><input type="radio" name="refrigerante" value="${r}">${r}</label>`).join('');
$$('input[type=tel]').forEach(mascaraTel);

function toast(t) { const e = $('#toast'); e.textContent = t; e.hidden = false; clearTimeout(toast.t); toast.t = setTimeout(() => e.hidden = true, 4500); }
function geral(raiz, m) { const g = $('[data-geral]', raiz); g.textContent = m || ''; g.hidden = !m; }
function erroCampo(raiz, campo, msg) {
  const c = $(`[data-campo="${campo}"]`, raiz); if (!c) return false;
  c.classList.toggle('invalido', !!msg); const e = $('.msg-erro', c); if (e) e.textContent = msg || '';
  return true;
}
function limparErros(raiz) { $$('[data-campo]', raiz).forEach(c => erroCampo(raiz, c.dataset.campo, '')); }
function focoErro(raiz) { const c = $('.invalido', raiz); if (c) { c.scrollIntoView({ block: 'center' }); $('input:not(:disabled)', c)?.focus({ preventScroll: true }); } }
const salvar = () => guarda.gravar('rascunho', rasc);
const quem = () => ({ p_nome: eu.nome, p_telefone: eu.telefone });

/* ---------- entrada: nome + telefone na lista ---------- */
$('#form-porta').addEventListener('input', e => { erroCampo($('#form-porta'), e.target.name, ''); geral($('#form-porta')); });
$('#form-porta').addEventListener('submit', ev => {
  ev.preventDefault(); const f = ev.currentTarget, nome = $('#nome').value, tel = $('#telefone').value; limparErros(f); geral(f);
  if (!nomeOk(nome)) erroCampo(f, 'nome', 'Informe seu nome completo (nome e sobrenome).');
  if (!telOk(tel)) erroCampo(f, 'telefone', 'Informe um celular válido com DDD. Exemplo: (27) 99999-9999.');
  if ($('.invalido', f)) return focoErro(f);
  ocupado($('button', f), async () => {
    const r = await rpc('virada_entrar', { p_nome: nome, p_telefone: tel });
    if (!r.ok) { if (!(r.campo && erroCampo(f, r.campo, r.msg))) geral(f, r.msg); return; }
    await entrou(r); aoTopo();
  });
});
const aoTopo = () => scrollTo({ top: $('#dentro').getBoundingClientRect().top + scrollY - 12 });
async function entrou(r) {
  eu = { nome: r.nome, telefone: r.telefone }; guarda.gravar('entrada', eu);
  if (rasc.tel !== eu.telefone) { rasc = { tel: eu.telefone }; form.reset(); }
  insc = r.inscricao; espera = r.espera; $('#ola').textContent = eu.nome;
  if (insc) { rasc = { tel: eu.telefone }; salvar(); comprovante(); }
  $('#porta').hidden = true; $('#dentro').hidden = false;
  preencher(rasc.dados); etapa = 'form'; await atualizar();
  if (!insc && rasc.token && rasc.dados) irPagar();
}
function sair(msg) {
  eu = null; insc = null; espera = null; rasc = {}; etapa = 'form'; guarda.gravar('entrada', null); guarda.gravar('rascunho', null); form.reset(); outro();
  $('#form-porta').reset(); $('#dentro').hidden = true; $('#porta').hidden = false; geral($('#form-porta'), msg);
}
$('#trocar').onclick = () => { sair(); scrollTo(0, 0); };
async function revalidar() {
  if (!eu) return; const t = eu.telefone, r = await rpc('virada_entrar', quem());
  if (!eu || eu.telefone !== t) return;
  if (r.erro === 'fora') return sair(r.msg);
  if (r.ok) { const tinha = !!insc; insc = r.inscricao; espera = r.espera; if (insc) comprovante(); else if (tinha) $('#sucesso').hidden = true; desenhar(); }
}

/* ---------- vagas ao vivo ---------- */
async function atualizar() {
  const r = await rpc('virada_publico');
  if (r.ok) { st = r; $('#bloco-erro').hidden = true; } else if (!st) { $('#bloco-erro').hidden = false; $('#v-insc').textContent = 'Sem conexão'; return; }
  desenhar();
}
function desenhar() {
  if (!st || !eu) return;
  const lotado = st.vagas === 0, reservada = !lotado && st.reservada && espera !== 'chamado', fechado = lotado || reservada;
  $('#v-num').textContent = st.vagas;
  $('#v-rot').innerHTML = st.vagas === 1 ? 'vaga<br>disponível' : 'vagas<br>disponíveis';
  $('#v-barra').style.width = Math.min(100, st.inscritos / st.capacidade * 100) + '%';
  $('#v-insc').textContent = st.inscritos === 1 ? '1 inscrito' : st.inscritos + ' inscritos';
  $('#v-cta').hidden = !!insc; $('#v-cta').textContent = fechado ? 'VER LISTA DE ESPERA' : 'QUERO ME INSCREVER';
  const c = $('#contato'); c.hidden = !st.contato;
  if (st.contato) c.href = `https://wa.me/55${st.contato}?text=` + encodeURIComponent('Olá! Tenho uma dúvida sobre a Virada com o DEEP 2027.');
  for (const [k, v] of Object.entries(st.carnes)) {
    const i = $(`input[name=carne][value=${k}]`), s = $('small', i.parentNode);
    i.disabled = !v.livre;
    if (!v.livre && i.checked) { i.checked = false; if (etapa === 'form') erroCampo(form, 'carne', `${CARNES[k]} esgotou. Escolha outra opção.`); }
    s.textContent = !v.livre ? 'ESGOTADO' : v.restam != null && v.restam <= 5 ? (v.restam === 1 ? 'resta 1' : `restam ${v.restam}`) : '';
  }
  const pagando = !insc && etapa === 'pagar', lista = !insc && !pagando && fechado;
  $('#inscricao').hidden = !!insc; $('#cancelar').hidden = !insc; $('#sucesso').hidden = !insc;
  $('#bloco-pagar').hidden = !pagando;
  $('#bloco-espera').hidden = !lista;
  $('#e-lotado').hidden = !lotado; $('#e-reservada').hidden = lotado;
  $('#e-entrar').hidden = !!espera; $('#e-ok').hidden = !espera;
  if (espera) $('#e-ok').innerHTML = '<p><strong>Você está na lista de espera.</strong></p><p>Se uma vaga for liberada, a liderança entra em contato pelo seu WhatsApp.</p>';
  $('#bloco-breve').hidden = pagando || lista || st.aberto;
  $('#bloco-form').hidden = pagando || lista || !st.aberto;
  $('#convocado').hidden = espera !== 'chamado';
  $$('.info').forEach(x => x.hidden = pagando); // na hora de pagar, só o pagamento na tela
  const passo = insc ? 3 : pagando ? 2 : 1; $('#passos').hidden = lista || (!st.aberto && !insc);
  $$('#passos li').forEach(x => { x.className = +x.dataset.p < passo || insc ? 'feito' : +x.dataset.p === passo ? 'atual' : ''; +x.dataset.p === passo ? x.setAttribute('aria-current', 'step') : x.removeAttribute('aria-current'); });
}
$('#recarregar').onclick = e => ocupado(e.currentTarget, atualizar);

/* ---------- formulário ---------- */
function ler() {
  const f = new FormData(form), g = k => String(f.get(k) || '').trim();
  return { carne: g('carne'), refrigerante: g('refrigerante'), refrigerante_outro: g('refrigerante_outro'),
    ciente: f.has('ciente') };
}
const outro = () => { $('#c-outro').hidden = form.elements.refrigerante.value !== 'Outro'; };
function preencher(d) {
  for (const [k, v] of Object.entries(d || {})) { const els = form.elements[k]; if (!els) continue; if (typeof v === 'boolean') els.checked = v; else els.value = v; }
  outro();
}
form.addEventListener('input', e => { outro(); $('#form-erro').hidden = true; erroCampo(form, e.target.name, ''); rasc.dados = ler(); salvar(); });
function validar(d) {
  const e = {};
  if (!d.carne) e.carne = 'Escolha uma categoria de carne.';
  if (!d.refrigerante) e.refrigerante = 'Escolha o refrigerante que você vai levar.';
  if (d.refrigerante === 'Outro' && d.refrigerante_outro.length < 2) e.refrigerante_outro = 'Escreva qual refrigerante você vai levar.';
  if (!d.ciente) e.ciente = 'Toque aqui em cima para confirmar.';
  return e;
}
form.addEventListener('submit', ev => {
  ev.preventDefault(); limparErros(form); $('#form-erro').hidden = true;
  const d = ler(), e = validar(d);
  if (Object.keys(e).length) { for (const k in e) erroCampo(form, k, e[k]); $('#form-erro').textContent = 'Faltam informações. Confira os campos marcados.'; $('#form-erro').hidden = false; return focoErro(form); }
  ocupado($('button', form), async () => {
    const r = await rpc('virada_iniciar', { p: { ...d, ciente_carne: d.ciente, ciente_refri: d.ciente, ciente_valor: d.ciente, ...eu, anterior: rasc.anterior || null } });
    if (!r.ok) {
      if (r.erro === 'fora') return sair(r.msg);
      if (r.erro !== 'rede') { await revalidar(); await atualizar(); }
      if (r.campo && erroCampo(form, r.campo, r.msg)) return focoErro(form);
      $('#form-erro').textContent = r.msg; $('#form-erro').hidden = false; return;
    }
    rasc = { tel: eu.telefone, dados: d, token: r.token, acessou: r.acessou, pixId: rasc.pixId, pixAte: rasc.pixAte }; salvar(); await irPagar(true);
  });
});

/* ---------- contribuição ---------- */
function linhas(o) { return Object.entries(o).map(([k, v]) => `<div><dt>${k}</dt><dd>${esc(v)}</dd></div>`).join(''); }
async function irPagar(foco) {
  etapa = 'pagar'; const d = rasc.dados, t = rasc.token;
  $('#p-dados').innerHTML = linhas({ Nome: eu.nome, Telefone: telFmt(eu.telefone), Carne: CARNES[d.carne] + ' (500 g)', Refrigerante: d.refrigerante === 'Outro' ? d.refrigerante_outro : d.refrigerante });
  $('#p-erro').hidden = true; $('#pix-area').hidden = true; pix = null; modo(); liberar(); desenhar();
  if (foco) { aoTopo(); $('#bloco-pagar').focus({ preventScroll: true }); }
  carregarQr(); // já deixa o gerador pronto, para o QR aparecer na hora
  let r; for (let n = 0; n < 4; n++) { r = await rpc('virada_pix', { p_token: t }); if (rasc.token !== t) return; if (r.erro !== 'rede') break; await new Promise(x => setTimeout(x, 1200)); }
  if (r.erro === 'etapa') return expirou(r.msg);
  pix = r.ok && r.chave ? r : null; modo(); prazo();
}
/* O código Pix vale 20 minutos no app. Não prende vaga nem bloqueia ninguém; quem já pagou pode finalizar mesmo depois. */
const PRAZO = 20 * 60e3;
function codigo() {
  if (!rasc.pixAte || Date.now() >= rasc.pixAte) { rasc.pixId = 'VIRADA' + eu.telefone + String(Math.floor(Math.random() * 9000) + 1000); rasc.pixAte = Date.now() + PRAZO; salvar(); }
  prazo(); return pixCodigo(pix.chave, pix.valor, rasc.pixId);
}
function prazo() {
  const p = $('#pix-prazo'), f = (rasc.pixAte || 0) - Date.now(); p.hidden = !pix || !rasc.pixAte; if (p.hidden) return;
  const venceu = f <= 0; let t;
  if (venceu) { $('#pix-area').hidden = true; $('#pix-area').innerHTML = ''; t = 'O código Pix venceu. Se já pagou, é só finalizar abaixo. Se ainda não pagou, toque para gerar um novo.'; }
  else t = `Código válido por ${Math.floor(f / 60e3)}:${String(Math.floor(f / 1e3) % 60).padStart(2, '0')}`;
  if (p.textContent !== t) p.textContent = t;
  p.setAttribute('aria-live', 'off');
  $('#pix-copiar').textContent = venceu ? 'COPIAR NOVO CÓDIGO PIX: R$ 7,00' : 'COPIAR CÓDIGO PIX: R$ 7,00'; $('#pix-qr').textContent = venceu ? 'GERAR NOVO QR CODE: R$ 7,00' : 'GERAR QR CODE PIX: R$ 7,00';
}
setInterval(() => { if (etapa === 'pagar' && !document.hidden) prazo(); }, 1000);
const carregarQr = () => window.qrcode ? Promise.resolve() : new Promise(ok => { const s = document.createElement('script'); s.src = 'qrcode.js?v=6'; s.onload = ok; s.onerror = () => { s.remove(); ok(); }; document.head.append(s); });
function modo() { // com chave Pix cadastrada, o Pix no app vem primeiro e o InfinitePay vira a opção do cartão
  $('#pix').hidden = !pix; $('#p-link').classList.toggle('claro', !!pix);
  $('#p-link').textContent = pix ? 'PAGAR R$ 7,23 COM CARTÃO' : 'PAGAR R$ 7,23 PELO INFINITEPAY';
  $('#p-info').textContent = pix ? 'O cartão abre na página do InfinitePay. Depois, volte aqui para finalizar.' : 'Abre em outra página. Lá, escolha Pix para ver o QR Code ou copiar o código. Depois, volte aqui para finalizar.';
}
function liberar() {
  $('#p-fim').disabled = !rasc.acessou; $('#p-fim').textContent = rasc.acessou ? 'JÁ PAGUEI: FINALIZAR INSCRIÇÃO' : 'FINALIZAR MINHA INSCRIÇÃO';
  $('#p-dica').textContent = rasc.acessou ? 'Já pagou? Toque abaixo para garantir sua vaga.' : 'Este botão libera depois que você acessar o pagamento.';
}
function acessou() { rasc.acessou = true; salvar(); rpc('virada_pagamento_aberto', { p_token: rasc.token }); setTimeout(liberar, 600); }
function expirou(m) { rasc = { tel: eu.telefone, dados: rasc.dados }; etapa = 'form'; salvar(); desenhar(); $('#form-erro').textContent = m; $('#form-erro').hidden = false; }
$('#pix-copiar').onclick = async () => {
  const cod = codigo();
  try { await navigator.clipboard.writeText(cod); }
  catch { const t = document.createElement('textarea'); t.value = cod; document.body.append(t); t.select(); const ok = document.execCommand('copy'); t.remove(); if (!ok) return toast('Não consegui copiar. Use o QR Code.'); }
  toast('Código copiado! Pague no app do seu banco e volte aqui para finalizar.'); acessou();
};
$('#pix-qr').onclick = e => ocupado(e.currentTarget, async () => {
  await carregarQr();
  if (!window.qrcode) return toast('Não consegui gerar o QR Code. Copie o código Pix.');
  const q = qrcode(0, 'M'); q.addData(codigo()); q.make(); const a = $('#pix-area'); a.innerHTML = q.createSvgTag({ cellSize: 6, margin: 6, scalable: true }); a.setAttribute('role', 'img'); a.setAttribute('aria-label', 'QR Code do Pix de R$ 7,00'); a.hidden = false; a.scrollIntoView({ block: 'center' }); acessou();
});
$('#p-link').onclick = e => ocupado(e.currentTarget, async () => {
  $('#p-erro').hidden = true;
  const w = open('', '_blank'); // abre já no toque, senão o celular bloqueia
  const r = await chamar(VIRADA.cobranca, { p_token: rasc.token });
  if (!r.ok) { w?.close(); if (r.erro === 'etapa') return expirou(r.msg); $('#p-erro').textContent = r.msg; $('#p-erro').hidden = false; return; }
  acessou(); if (w) { w.opener = null; w.location.href = r.link; } else setTimeout(() => location.href = r.link, 300);
});
$('#p-voltar').onclick = () => { etapa = 'form'; rasc.anterior = rasc.token; rasc.token = null; salvar(); desenhar(); $('#inscricao').scrollIntoView(); };
$('#p-fim').onclick = e => ocupado(e.currentTarget, async () => {
  $('#p-erro').hidden = true;
  let r = await rpc('virada_finalizar', { p_token: rasc.token });
  if (r.erro === 'rede') { await new Promise(x => setTimeout(x, 1200)); r = await rpc('virada_finalizar', { p_token: rasc.token }); } // repetir é seguro: não duplica
  if (r.erro === 'pagamento' && rasc.acessou) { // o aviso de acesso não chegou ao servidor (internet oscilou)
    const m = await rpc('virada_pagamento_aberto', { p_token: rasc.token });
    r = m.ok ? await rpc('virada_finalizar', { p_token: rasc.token }) : { ok: false, erro: 'rede', msg: m.msg || r.msg };
  }
  if (r.ok) {
    insc = r.inscricao; espera = null; rasc = { tel: eu.telefone }; salvar(); form.reset(); outro(); etapa = 'form';
    comprovante(); desenhar(); aoTopo(); $('#sucesso').focus({ preventScroll: true }); return atualizar();
  }
  if (r.erro === 'etapa') return expirou(r.msg);
  const p = $('#p-erro'); p.innerHTML = `<p>${esc(r.msg)}</p>`;
  if (r.erro === 'carne_esgotada') p.innerHTML += '<p>Toque em "Corrigir meus dados" e escolha outra. Você não precisa pagar de novo.</p>';
  if (['lotado', 'reservada', 'duplicado', 'fora'].includes(r.erro)) p.innerHTML += '<p>Se você já fez a contribuição, fale com a liderança: Eltinho e Day.</p>';
  if (['lotado', 'reservada'].includes(r.erro)) p.innerHTML += '<button type="button" class="btn claro" data-lista>IR PARA A LISTA DE ESPERA</button>';
  p.hidden = false; if (r.erro !== 'rede') atualizar();
});
$('#p-erro').addEventListener('click', e => { if (!e.target.matches('[data-lista]')) return; etapa = 'form'; rasc = { tel: eu.telefone, dados: rasc.dados }; salvar(); desenhar(); $('#inscricao').scrollIntoView(); });

/* ---------- confirmação ---------- */
function comprovante() {
  const i = insc;
  $('#s-pago').innerHTML = i.pago ? '<strong>Pagamento confirmado.</strong> Está tudo certo com a sua inscrição.' : '<strong>Aguardando a confirmação do pagamento.</strong> Sua vaga já está garantida. A liderança confere e o aviso aparece aqui.';
  $('#s-dados').innerHTML = linhas({ Nome: i.nome, Telefone: telFmt(i.telefone), Carne: CARNES[i.carne], Refrigerante: i.refrigerante, Data: EVENTO.data });
  $('#s-levar').textContent = `500 g de ${CARNES[i.carne].toLowerCase()} e 1 refrigerante (${i.refrigerante}).`;
  const t = `*${EVENTO.nome}*\nInscrição realizada!\n\n*Nome:* ${i.nome}\n*Telefone:* ${telFmt(i.telefone)}\n*Data:* ${EVENTO.data}\n\n*Vou levar:*\n- 500 g de ${CARNES[i.carne].toLowerCase()}\n- 1 refrigerante: ${i.refrigerante}\n- Contribuição obrigatória: R$ 7,00 no Pix ou R$ 7,23 no cartão\n\nApós o culto na Fonte de Vida, seguimos em comboio até o local.`;
  $('#s-zap').href = 'https://wa.me/?text=' + encodeURIComponent(t);
  const ios = /iPhone|iPad|iPod|Macintosh/.test(navigator.userAgent), a = $('#s-cal');
  if (ios) a.href = 'evento.ics';
  else { a.target = '_blank'; a.rel = 'noopener'; a.href = 'https://calendar.google.com/calendar/render?action=TEMPLATE&text=' + encodeURIComponent('Virada com o DEEP 2027') + '&dates=20261231/20270102&details=' + encodeURIComponent('Após o culto na Fonte de Vida, seguimos em comboio até o local.\nLevar: 500 g da carne escolhida e 1 refrigerante.\nContribuição: R$ 7,00.'); }
}

/* ---------- lista de espera e cancelamento ---------- */
$('#e-btn').onclick = e => ocupado(e.currentTarget, async () => {
  geral($('#e-entrar')); const r = await rpc('virada_espera_entrar', quem());
  if (!r.ok) { geral($('#e-entrar'), r.msg); if (r.erro !== 'rede') { await revalidar(); atualizar(); } return; }
  espera = 'aguardando'; desenhar(); toast(`Você entrou na lista de espera. Posição: ${r.posicao}.`);
});
$('#c-btn').onclick = e => ocupado(e.currentTarget, async () => {
  const c = $('#cancelar'); geral(c); if (!$('#c-certeza').checked) return geral(c, 'Marque a confirmação de que deseja cancelar.');
  const r = await rpc('virada_desistir', quem()); if (!r.ok) return geral(c, r.msg);
  insc = null; $('#c-certeza').checked = false; $('details', c).open = false; await atualizar(); toast('Inscrição cancelada. Sua vaga foi liberada.'); $('.vagas').scrollIntoView();
});

/* ---------- início ---------- */
(async () => {
  if (!eu) return;
  const f = $('#form-porta'); $('#nome').value = eu.nome; $('#telefone').value = telFmt(eu.telefone);
  await ocupado($('button', f), async () => { const r = await rpc('virada_entrar', quem()); if (r.ok) { await entrou(r); if (etapa === 'pagar' || insc) aoTopo(); } else if (r.erro === 'fora') sair(r.msg); else geral(f, r.msg); });
})();
setInterval(() => { if (eu && !document.hidden && $('#porta').hidden) { atualizar(); if (++voltas % 5 === 0) revalidar(); } }, 6000);
document.addEventListener('visibilitychange', () => { if (!document.hidden && eu && $('#porta').hidden) { liberar(); revalidar(); atualizar(); if (etapa === 'pagar' && rasc.acessou && !insc) { const b = $('#p-fim'); b.scrollIntoView({ block: 'center' }); b.classList.add('pulsa'); setTimeout(() => b.classList.remove('pulsa'), 6000); } } });
