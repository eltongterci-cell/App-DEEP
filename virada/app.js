'use strict';
let st = null, rasc = guarda.ler('rascunho') || {}, forcaForm = false, etapa = rasc.token ? 'pagar' : 'form';
const form = $('#form');
$('#op-refri').innerHTML = [...REFRIS, 'Outro'].map(r => `<label class="opcao"><input type="radio" name="refrigerante" value="${r}">${r}</label>`).join('');
$$('input[type=tel]').forEach(mascaraTel);

function toast(t) { const e = $('#toast'); e.textContent = t; e.hidden = false; clearTimeout(toast.t); toast.t = setTimeout(() => e.hidden = true, 4500); }
function erroCampo(raiz, campo, msg) {
  const c = $(`[data-campo="${campo}"]`, raiz); if (!c) return false;
  c.classList.toggle('invalido', !!msg); const e = $('.msg-erro', c); if (e) e.textContent = msg || '';
  return true;
}
function limparErros(raiz) { $$('[data-campo]', raiz).forEach(c => erroCampo(raiz, c.dataset.campo, '')); }
function focoErro(raiz) { const c = $('.invalido', raiz); if (c) { c.scrollIntoView({ block: 'center' }); $('input:not(:disabled)', c)?.focus({ preventScroll: true }); } }

/* ---------- vagas ao vivo ---------- */
async function atualizar() {
  const r = await rpc('virada_publico');
  if (r.ok) { st = r; $('#bloco-erro').hidden = true; } else if (!st) { $('#bloco-erro').hidden = false; $('#v-insc').textContent = 'Sem conexão'; return; }
  desenhar();
}
function desenhar() {
  if (!st) return;
  const lotado = st.vagas === 0, reservada = !lotado && st.reservada;
  $('#v-num').textContent = st.vagas;
  $('#v-rot').innerHTML = st.vagas === 1 ? 'vaga<br>disponível' : 'vagas<br>disponíveis';
  $('#v-barra').style.width = Math.min(100, st.inscritos / st.capacidade * 100) + '%';
  $('#v-insc').textContent = st.inscritos === 1 ? '1 inscrito' : st.inscritos + ' inscritos';
  $('#v-cta').textContent = lotado || reservada ? 'ENTRAR NA LISTA DE ESPERA' : 'QUERO ME INSCREVER';
  const c = $('#contato'); c.hidden = !st.contato;
  if (st.contato) c.href = `https://wa.me/55${st.contato}?text=` + encodeURIComponent('Olá! Tenho uma dúvida sobre a Virada com o DEEP 2027.');
  for (const [k, v] of Object.entries(st.carnes)) {
    const i = $(`input[name=carne][value=${k}]`), s = $('small', i.parentNode);
    i.disabled = !v.livre;
    if (!v.livre && i.checked) { i.checked = false; if (etapa === 'form') erroCampo(form, 'carne', `${CARNES[k]} esgotou. Escolha outra opção.`); }
    s.textContent = !v.livre ? 'ESGOTADO' : v.restam != null && v.restam <= 5 ? (v.restam === 1 ? 'resta 1' : `restam ${v.restam}`) : '';
  }
  const pagando = etapa === 'pagar';
  const espera = !pagando && (lotado || (reservada && !forcaForm));
  $('#bloco-pagar').hidden = !pagando;
  $('#bloco-espera').hidden = !espera;
  $('#e-lotado').hidden = !lotado; $('#e-reservada').hidden = lotado;
  $('#bloco-breve').hidden = pagando || espera || st.aberto;
  $('#bloco-form').hidden = pagando || espera || !st.aberto;
  $('#convocado').hidden = !reservada;
  const j = guarda.ler('inscricao');
  $('#ja-inscrito').hidden = !j || !$('#sucesso').hidden;
  if (j) $('#ja-inscrito').innerHTML = `Inscrição feita neste aparelho: <strong>${esc(j.nome)}</strong>. <a href="#sucesso" id="ver-insc">Ver comprovante da inscrição</a>`;
}
$('#ja-inscrito').addEventListener('click', e => { if (e.target.id === 'ver-insc') { e.preventDefault(); sucesso(guarda.ler('inscricao')); } });
$('#recarregar').onclick = e => ocupado(e.currentTarget, atualizar);
$('#e-chamado').onclick = () => { forcaForm = true; desenhar(); $('#nome').focus(); };

/* ---------- formulário ---------- */
function ler() {
  const f = new FormData(form), g = k => String(f.get(k) || '').trim();
  return { nome: g('nome'), telefone: g('telefone'), carne: g('carne'), refrigerante: g('refrigerante'), refrigerante_outro: g('refrigerante_outro'),
    ciente_carne: f.has('ciente_carne'), ciente_refri: f.has('ciente_refri'), ciente_valor: f.has('ciente_valor') };
}
function preencher(d) {
  for (const [k, v] of Object.entries(d || {})) {
    const els = form.elements[k]; if (!els) continue;
    if (typeof v === 'boolean') els.checked = v; else els.value = v;
  }
  outro();
}
const outro = () => { $('#c-outro').hidden = form.elements.refrigerante.value !== 'Outro'; };
const salvar = () => guarda.gravar('rascunho', rasc);
form.addEventListener('input', e => { outro(); $('#form-erro').hidden = true; erroCampo(form, e.target.name, ''); rasc.dados = ler(); salvar(); });
function validar(d) {
  const e = {};
  if (!nomeOk(d.nome)) e.nome = 'Informe seu nome completo (nome e sobrenome).';
  if (!telOk(d.telefone)) e.telefone = 'Informe um celular válido com DDD. Exemplo: (27) 99999-9999.';
  if (!d.carne) e.carne = 'Escolha uma categoria de carne.';
  if (!d.refrigerante) e.refrigerante = 'Escolha o refrigerante que você vai levar.';
  if (d.refrigerante === 'Outro' && d.refrigerante_outro.length < 2) e.refrigerante_outro = 'Escreva qual refrigerante você vai levar.';
  if (!d.ciente_carne) e.ciente_carne = 'Confirme para continuar.';
  if (!d.ciente_refri) e.ciente_refri = 'Confirme para continuar.';
  if (!d.ciente_valor) e.ciente_valor = 'Confirme para continuar.';
  return e;
}
form.addEventListener('submit', ev => {
  ev.preventDefault(); limparErros(form); $('#form-erro').hidden = true;
  const d = ler(), e = validar(d);
  if (Object.keys(e).length) { for (const k in e) erroCampo(form, k, e[k]); $('#form-erro').textContent = 'Faltam informações. Confira os campos marcados.'; $('#form-erro').hidden = false; return focoErro(form); }
  ocupado($('button', form), async () => {
    const r = await rpc('virada_iniciar', { p: { ...d, anterior: rasc.token || rasc.anterior || null } });
    if (!r.ok) {
      if (r.erro !== 'rede') await atualizar();
      if (r.campo && erroCampo(form, r.campo, r.msg)) return focoErro(form);
      $('#form-erro').textContent = r.msg; $('#form-erro').hidden = false; return;
    }
    rasc = { dados: d, token: r.token, link: r.link, acessou: r.acessou }; salvar(); irPagar(true);
  });
});

/* ---------- contribuição ---------- */
function linhas(o) { return Object.entries(o).map(([k, v]) => `<div><dt>${k}</dt><dd>${esc(v)}</dd></div>`).join(''); }
function irPagar(foco) {
  etapa = 'pagar'; const d = rasc.dados;
  $('#p-dados').innerHTML = linhas({ Nome: d.nome, Telefone: telFmt(d.telefone), Carne: CARNES[d.carne] + ' (500 g)', Refrigerante: d.refrigerante === 'Outro' ? d.refrigerante_outro : d.refrigerante });
  $('#p-link').href = rasc.link; $('#p-erro').hidden = true; liberar(); desenhar();
  if (foco) { $('#bloco-pagar').scrollIntoView(); $('#bloco-pagar').focus({ preventScroll: true }); }
}
function liberar() {
  $('#p-fim').disabled = !rasc.acessou;
  $('#p-dica').textContent = rasc.acessou ? 'Você acessou a página do InfinitePay. Depois de fazer sua contribuição por lá, finalize aqui.' : 'Este botão libera depois que você acessar o InfinitePay.';
}
$('#p-link').addEventListener('click', () => { rasc.acessou = true; salvar(); rpc('virada_pagamento_aberto', { p_token: rasc.token }); setTimeout(liberar, 600); });
$('#p-voltar').onclick = () => { etapa = 'form'; rasc.anterior = rasc.token; rasc.token = null; salvar(); desenhar(); if ($('#bloco-form').hidden) return; $('#bloco-form').scrollIntoView(); };
$('#p-fim').onclick = e => ocupado(e.currentTarget, async () => {
  $('#p-erro').hidden = true;
  let r = await rpc('virada_finalizar', { p_token: rasc.token });
  if (r.erro === 'pagamento' && rasc.acessou) { // o aviso de acesso não chegou ao servidor (internet oscilou)
    const m = await rpc('virada_pagamento_aberto', { p_token: rasc.token });
    r = m.ok ? await rpc('virada_finalizar', { p_token: rasc.token }) : { ok: false, erro: 'rede', msg: m.msg || r.msg };
  }
  if (r.ok) {
    guarda.gravar('inscricao', r.inscricao); rasc = {}; guarda.gravar('rascunho', null); form.reset(); outro(); etapa = 'form'; forcaForm = false;
    sucesso(r.inscricao); return atualizar();
  }
  const p = $('#p-erro');
  p.innerHTML = `<p>${esc(r.msg)}</p>`;
  if (r.erro === 'carne_esgotada') p.innerHTML += '<p>Toque em "Corrigir meus dados" e escolha outra. Você não precisa pagar de novo.</p>';
  if (['lotado', 'reservada', 'duplicado'].includes(r.erro)) p.innerHTML += '<p>Se você já fez a contribuição de R$ 7,00, fale com a liderança: Eltinho e Day.</p>';
  if (['lotado', 'reservada'].includes(r.erro)) p.innerHTML += '<button type="button" class="btn claro" data-lista>IR PARA A LISTA DE ESPERA</button>';
  if (r.erro === 'etapa') { rasc.token = null; etapa = 'form'; salvar(); desenhar(); $('#form-erro').textContent = r.msg; $('#form-erro').hidden = false; return; }
  p.hidden = false; if (r.erro !== 'rede') atualizar();
});
$('#p-erro').addEventListener('click', e => { if (!e.target.matches('[data-lista]')) return;
  const d = rasc.dados; etapa = 'form'; forcaForm = false; rasc = { dados: d }; salvar(); $('#e-nome').value = d.nome; $('#e-tel').value = telFmt(d.telefone); desenhar(); $('#inscricao').scrollIntoView(); });

/* ---------- confirmação ---------- */
function sucesso(i) {
  if (!i) return;
  $('#s-dados').innerHTML = linhas({ Nome: i.nome, Telefone: telFmt(i.telefone), Carne: CARNES[i.carne], Refrigerante: i.refrigerante, Data: EVENTO.data });
  $('#s-levar').textContent = `500 g de ${CARNES[i.carne].toLowerCase()} e 1 refrigerante (${i.refrigerante}).`;
  $('#s-codigo').textContent = i.codigo;
  const t = `*${EVENTO.nome}*\nInscrição realizada!\n\n*Nome:* ${i.nome}\n*Telefone:* ${telFmt(i.telefone)}\n*Data:* ${EVENTO.data}\n\n*Vou levar:*\n- 500 g de ${CARNES[i.carne].toLowerCase()}\n- 1 refrigerante: ${i.refrigerante}\n- Contribuição obrigatória: R$ 7,00\n\nApós o culto na Fonte de Vida, seguimos em comboio até o local.\n\nCódigo de cancelamento: ${i.codigo}`;
  $('#s-zap').href = 'https://wa.me/?text=' + encodeURIComponent(t);
  const ios = /iPhone|iPad|iPod|Macintosh/.test(navigator.userAgent), a = $('#s-cal');
  if (ios) a.href = 'evento.ics';
  else { a.target = '_blank'; a.rel = 'noopener'; a.href = 'https://calendar.google.com/calendar/render?action=TEMPLATE&text=' + encodeURIComponent('Virada com o DEEP 2027') + '&dates=20261231/20270102&details=' + encodeURIComponent('Após o culto na Fonte de Vida, seguimos em comboio até o local.\nLevar: 500 g da carne escolhida e 1 refrigerante.\nContribuição: R$ 7,00.'); }
  $('#sucesso').hidden = false; $('#ja-inscrito').hidden = true; $('#sucesso').scrollIntoView(); $('#sucesso').focus({ preventScroll: true });
}
$('#s-outra').onclick = () => { $('#sucesso').hidden = true; desenhar(); $('#inscricao').scrollIntoView(); };

/* ---------- lista de espera e cancelamento ---------- */
$('#form-espera').addEventListener('submit', ev => {
  ev.preventDefault(); const f = ev.currentTarget, nome = f.nome.value, tel = f.telefone.value, g = $('[data-geral]', f);
  limparErros(f); g.hidden = true;
  if (!nomeOk(nome)) erroCampo(f, 'nome', 'Informe seu nome completo (nome e sobrenome).');
  if (!telOk(tel)) erroCampo(f, 'telefone', 'Informe um celular válido com DDD.');
  if ($('.invalido', f)) return focoErro(f);
  ocupado($('button', f), async () => {
    const r = await rpc('virada_espera_entrar', { p_nome: nome, p_telefone: tel });
    if (!r.ok) { if (r.campo && erroCampo(f, r.campo, r.msg)) return; g.textContent = r.msg; g.hidden = false; return atualizar(); }
    f.hidden = true; const o = $('#e-ok'); o.hidden = false;
    o.innerHTML = `<p><strong>${esc(r.nome)}, você está na lista de espera.</strong></p><p>Posição: ${r.posicao}. Cadastro em ${quando(r.criada_em)}. Se uma vaga for liberada, a liderança entra em contato pelo seu WhatsApp.</p>`;
    atualizar();
  });
});
$('#form-cancelar').addEventListener('submit', ev => {
  ev.preventDefault(); const f = ev.currentTarget, g = $('[data-geral]', f); limparErros(f); g.hidden = true;
  if (!telOk(f.telefone.value)) erroCampo(f, 'telefone', 'Informe o celular cadastrado, com DDD.');
  if (f.codigo.value.trim().length !== 6) erroCampo(f, 'codigo', 'O código tem 6 caracteres.');
  if ($('.invalido', f)) return focoErro(f);
  if (!f.certeza.checked) { g.textContent = 'Marque a confirmação de que deseja cancelar.'; g.hidden = false; return; }
  ocupado($('button', f), async () => {
    const r = await rpc('virada_cancelar', { p_telefone: f.telefone.value, p_codigo: f.codigo.value });
    if (!r.ok) { g.textContent = r.msg; g.hidden = false; return; }
    const j = guarda.ler('inscricao'); if (j && j.telefone === telDigitos(f.telefone.value)) { guarda.gravar('inscricao', null); $('#sucesso').hidden = true; }
    f.hidden = true; $('#c-ok').hidden = false; $('#c-ok').textContent = `${r.nome}, sua inscrição foi cancelada e a vaga foi liberada.`;
    atualizar();
  });
});
$('#cancelar').addEventListener('toggle', e => { const j = guarda.ler('inscricao'); if (e.target.open && j && !$('#c-tel').value) { $('#c-tel').value = telFmt(j.telefone); $('#c-cod').value = j.codigo; } });

$('#compartilhar').onclick = async () => {
  const url = location.origin + location.pathname, d = { title: EVENTO.nome, text: 'Virada com o DEEP 2027: churrasco, jogos e comunhão a noite toda. São 60 vagas. Faça sua inscrição:', url };
  if (navigator.share) { try { await navigator.share(d); return; } catch (e) { if (e.name === 'AbortError') return; } }
  try { await navigator.clipboard.writeText(url); toast('Link copiado. Agora é só colar no WhatsApp.'); } catch { open('https://wa.me/?text=' + encodeURIComponent(d.text + ' ' + url)); }
};

preencher(rasc.dados);
if (rasc.token && rasc.dados && rasc.link) irPagar(); else etapa = 'form';
atualizar();
setInterval(() => { if (!document.hidden) atualizar(); }, 6000);
document.addEventListener('visibilitychange', () => { if (!document.hidden) { liberar(); atualizar(); } });
window.addEventListener('pageshow', e => { if (e.persisted) { liberar(); atualizar(); } });
