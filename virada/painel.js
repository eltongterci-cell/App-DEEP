'use strict';
let sessao = guarda.ler('sessao'), D = null, aba = 'resumo', codigo = null, assinatura = '', esgotadas = null, arquivo = null;
const PUBLICO = new URL('./', location.href).href;
function toast(t) { const e = $('#toast'); e.textContent = t; e.hidden = false; clearTimeout(toast.t); toast.t = setTimeout(() => e.hidden = true, 5000); }
function geral(f, m) { const g = $('[data-geral]', f); g.textContent = m || ''; g.hidden = !m; }
function tela(t) { for (const x of ['login', 'ativar', 'painel']) $('#t-' + x).hidden = x !== t; $('#sair').hidden = t !== 'painel'; }
mascaraTel($('#whatsapp_contato'));

/* ---------- acesso ---------- */
function entrou(r) { sessao = r.sessao; guarda.gravar('sessao', sessao); assinatura = ''; esgotadas = null; history.replaceState(null, '', location.pathname); carregar(); }
$('#f-login').addEventListener('submit', e => { e.preventDefault(); const f = e.currentTarget; geral(f);
  ocupado($('button', f), async () => { const r = await rpc('virada_admin_entrar', { p_usuario: f.usuario.value, p_senha: f.senha.value }); if (!r.ok) return geral(f, r.msg); f.reset(); entrou(r); }); });
$('#f-ativar').addEventListener('submit', e => { e.preventDefault(); const f = e.currentTarget; geral(f);
  if ($('#a1').value.length < 8) return geral(f, 'A senha precisa ter pelo menos 8 caracteres.');
  if ($('#a1').value !== $('#a2').value) return geral(f, 'As senhas não são iguais.');
  ocupado($('button', f), async () => { const r = await rpc('virada_admin_ativar', { p_codigo: codigo, p_senha: $('#a1').value }); if (!r.ok) return geral(f, r.msg); f.reset(); entrou(r); }); });
$('#sair').onclick = async () => { await rpc('virada_admin_sair', { p_sessao: sessao }); fora(); };
function fora(m) { sessao = null; D = null; guarda.gravar('sessao', null); for (const id of ['l-inscritos', 'l-espera', 'l-canceladas', 'l-admins', 'l-registro', 'l-convidados', 'l-parados']) $('#' + id).innerHTML = ''; if ($('#dlg').open) $('#dlg').close(); tela('login'); geral($('#f-login'), m); }
async function acao(fn, corpo, ok) {
  const r = await rpc(fn, { p_sessao: sessao, ...corpo });
  if (r.erro === 'sessao') { fora(r.msg); return r; }
  if (r.ok) { if (ok) toast(ok); await carregar(); } return r;
}

/* ---------- dados ao vivo ---------- */
async function carregar() {
  if (!sessao) return;
  const s = sessao, [r, pr] = await Promise.all([rpc('virada_admin_painel', { p_sessao: s }), rpc('virada_admin_parados', { p_sessao: s })]);
  if (s !== sessao) return;
  if (r.erro === 'sessao') return fora(r.msg);
  if (!r.ok) { tela('painel'); $('#vivo').textContent = 'Sem conexão. Tentando de novo…'; return; }
  r.parados = pr.ok ? pr.lista : D?.parados || []; D = r; tela('painel'); $('#vivo').textContent = 'Atualizado às ' + new Date().toLocaleTimeString('pt-BR') + '. A tela se atualiza sozinha.';
  const a = JSON.stringify(r); if (a !== assinatura) { assinatura = a; desenhar(); }
}
const contar = (l, k) => l.reduce((o, i) => (o[i[k]] = (o[i[k]] || 0) + 1, o), {});
function dados() {
  const ativas = D.inscricoes.filter(i => i.situacao === 'ativa'), canc = D.inscricoes.filter(i => i.situacao === 'cancelada').sort((a, b) => b.cancelada_em.localeCompare(a.cancelada_em));
  const c = contar(ativas, 'carne'), rf = contar(ativas, 'refrigerante');
  const refris = [...REFRIS.map(n => [n, rf[n] || 0]), ...Object.entries(rf).filter(([n]) => !REFRIS.includes(n)).sort((a, b) => b[1] - a[1])];
  return { ativas, canc, pagos: ativas.filter(i => i.pago_em).length, espera: D.espera, cap: D.config.capacidade, vagas: Math.max(0, D.config.capacidade - ativas.length), refris,
    carnes: [['bovina', c.bovina || 0, D.config.limite_bovina], ['frango', c.frango || 0, D.config.limite_frango], ['linguica', c.linguica || 0, D.config.limite_linguica]] };
}
const li = (a, b) => `<li><span>${a}</span><b>${b}</b></li>`, vazio = t => `<p class="dica" style="padding:20px 0">${t}</p>`;
function desenhar() {
  const d = dados(), g = D.config;
  $('#numeros').innerHTML = `<div class="forte"><b>${d.ativas.length}</b><span>inscritos de ${d.cap}</span></div><div><b>${d.vagas}</b><span>${d.vagas === 1 ? 'vaga disponível' : 'vagas disponíveis'}</span></div><div><b>${d.pagos}</b><span>${d.pagos === 1 ? 'pagamento confirmado' : 'pagamentos confirmados'}</span></div><div><b>${d.ativas.length - d.pagos}</b><span>falta confirmar o pagamento</span></div><div><b>${d.espera.length}</b><span>na lista de espera</span></div><div><b>${d.canc.length}</b><span>canceladas</span></div>`;
  $('#c-carnes').innerHTML = d.carnes.map(([k, n, l]) => li(CARNES[k] + ` <span class="dica">${(n / 2).toLocaleString('pt-BR')} kg</span>`, l == null ? n : `${n} de ${l}`)).join('');
  $('#c-refris').innerHTML = d.refris.map(([n, q]) => li(esc(n), q)).join('');
  const esg = d.carnes.filter(([, n, l]) => l != null && n >= l).map(([k]) => k), av = [];
  if (!g.infinitetag) av.push(['As inscrições estão fechadas: falta colocar sua InfiniteTag em Ajustes.', 1]);
  if (!D.convidados.length) av.push(['A lista de convidados está vazia, então ninguém consegue entrar. Adicione as pessoas na aba Convidados.', 1]);
  for (const k of esg) av.push([`${CARNES[k]} atingiu o limite. Novas escolhas estão bloqueadas.`]);
  if (D.parados.length) av.push([`${D.parados.length === 1 ? '1 pessoa começou' : D.parados.length + ' pessoas começaram'} e não ${D.parados.length === 1 ? 'finalizou' : 'finalizaram'} a inscrição. Veja no fim da aba Inscritos.`]);
  if (d.vagas === 0) av.push(['As 60 vagas foram preenchidas. Novas inscrições estão bloqueadas.']);
  if (d.vagas > 0 && d.espera.length) av.push([`${d.vagas === 1 ? 'Há 1 vaga liberada' : `Há ${d.vagas} vagas liberadas`} e ${d.espera.length === 1 ? '1 pessoa' : d.espera.length + ' pessoas'} na lista de espera. Chame pela aba Lista de espera.`]);
  const abertas = d.carnes.reduce((t, [, n, l]) => l == null ? Infinity : t + Math.max(0, l - n), 0);
  if (abertas < d.vagas) av.push([`Os limites de carne só deixam entrar mais ${abertas} ${abertas === 1 ? 'pessoa' : 'pessoas'}, mas há ${d.vagas} vagas. Para preencher todas, aumente algum limite em Ajustes.`]);
  $$('[data-hoje]').forEach(x => { const c = d.carnes.find(y => y[0] === x.dataset.hoje); x.textContent = `Já escolheram: ${c[1]}.`; });
  $('#alertas').innerHTML = av.map(([t, e]) => `<p class="aviso ${e ? 'erro' : ''}" style="margin:0">${t}</p>`).join('');
  if (esgotadas) { const n = esg.filter(k => !esgotadas.includes(k)); if (n.length) { toast(`${n.map(k => CARNES[k]).join(' e ')}: limite atingido!`); navigator.vibrate?.(200); } }
  esgotadas = esg;

  listar();
  $('#b-parados').hidden = !D.parados.length;
  $('#l-parados').innerHTML = D.parados.map(x => `<div class="pessoa"><div><div class="nome">${esc(x.nome)}</div><div class="dica">${telFmt(x.telefone)} · ${quando(x.em)}<br>${x.abriu_pagamento ? '<span class="sel">Abriu o pagamento</span>' : 'Não chegou a abrir o pagamento'}</div></div>
    <div class="acoes"><a class="mini lj" target="_blank" rel="noopener" href="https://wa.me/55${x.telefone}?text=${encodeURIComponent(`A paz do Senhor, ${x.nome.split(' ')[0]}! Vimos que você começou a inscrição da Virada com o DEEP 2027, mas ainda não finalizou.\n\nPara garantir sua vaga, entre no link com seu nome e telefone e toque em finalizar:\n${PUBLICO}`)}">Lembrar no WhatsApp</a></div></div>`).join('');
  $('#l-espera').innerHTML = d.espera.map((e, n) => `<div class="pessoa"><div><div class="nome">${n + 1}. ${esc(e.nome)}</div><div class="dica">${telFmt(e.telefone)} · entrou em ${quando(e.criada_em)}${e.situacao === 'chamado' ? `<br><strong style="color:var(--laranja)">Chamado em ${quando(e.chamado_em)}</strong>` : ''}</div></div>
    <div class="acoes"><a class="mini lj" data-chamar="${e.id}" target="_blank" rel="noopener" href="https://wa.me/55${e.telefone}?text=${encodeURIComponent(`A paz do Senhor, ${e.nome.split(' ')[0]}! Abriu uma vaga no Virada com o DEEP 2027 e estamos chamando você da lista de espera.\n\nPara garantir, conclua sua inscrição usando este mesmo número de telefone:\n${PUBLICO}`)}">${e.situacao === 'chamado' ? 'Chamar de novo' : 'Chamar'}</a>${e.situacao === 'chamado' ? `<button class="mini" data-esp="aguardando" data-id="${e.id}">Desfazer</button>` : ''}<button class="mini" data-esp="removido" data-id="${e.id}">Remover</button></div></div>`).join('') || vazio('Ninguém na lista de espera.');
  $('#l-canceladas').innerHTML = d.canc.map(i => `<div class="pessoa"><div><div class="nome">${esc(i.nome)}</div><div class="dica">${telFmt(i.telefone)} · ${CARNES[i.carne]} · ${esc(i.refrigerante)}<br>Cancelada em ${quando(i.cancelada_em)} por ${esc(i.cancelada_por)}</div></div></div>`).join('') || vazio('Nenhuma inscrição cancelada.');
  $('#limpar').hidden = !d.canc.length;
  $('#l-admins').innerHTML = D.admins.filter(a => a.ativo).map(a => `<div class="pessoa"><div><div class="nome">${esc(a.nome)}${a.id === D.eu.id ? ' (você)' : ''}</div><div class="dica">Usuário: ${esc(a.usuario)}${a.tem_senha ? '' : ' · ainda não criou a senha'}</div></div><div class="acoes"><button class="mini" data-adm="link" data-id="${a.id}">Link para criar senha</button></div></div>`).join('');
  $('#l-registro').innerHTML = D.registro.map(r => li(`${esc(r.acao)}${r.detalhes.nome ? ': ' + esc(r.detalhes.nome) : ''}<br><span class="dica">${esc(r.quem)}</span>`, `<span class="dica">${quando(r.em)}</span>`)).join('') || li('Nenhuma ação ainda.', '');
  const f = $('#f-config'); if (!f.dataset.sujo) { for (const k of ['limite_bovina', 'limite_frango', 'limite_linguica']) f[k].value = g[k] ?? ''; f.infinitetag.value = g.infinitetag ? '$' + g.infinitetag : ''; f.whatsapp_contato.value = telFmt(g.whatsapp_contato); }
  if (!$('#f-pix').dataset.sujo) $('#chave_pix').value = g.chave_pix ?? '';
  convidados();
}
const plano = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
function listar() {
  const q = $('#busca').value.trim(), dig = q.replace(/\D/g, ''), falta = $('#i-falta').checked, l = dados().ativas.filter(i => (!falta || !i.pago_em) && (!q || plano(i.nome).includes(plano(q)) || (dig.length > 1 && i.telefone.includes(dig))));
  $('#l-inscritos').innerHTML = l.map(i => `<div class="pessoa"><div><div class="nome">${esc(i.nome)}</div><div class="dica">${telFmt(i.telefone)}<br>${CARNES[i.carne]} · ${esc(i.refrigerante)} · ${quando(i.criada_em)}<br>${i.pago_em ? `<span class="sel">Pago</span> · confirmado por ${esc(i.pago_por)} em ${quando(i.pago_em)}` : 'Falta confirmar o pagamento'}</div></div>
   <div class="acoes"><button class="mini ${i.pago_em ? '' : 'lj'}" data-pago="${i.id}">${i.pago_em ? 'Desmarcar pago' : 'Marcar como pago'}</button><a class="mini" target="_blank" rel="noopener" href="https://wa.me/55${i.telefone}">WhatsApp</a><button class="mini" data-editar="${i.id}">Editar</button><button class="mini" data-cancelar="${i.id}">Cancelar</button></div></div>`).join('') || vazio(q || falta ? 'Ninguém encontrado.' : 'Ainda não há inscritos.');
}
$('#busca').addEventListener('input', listar); $('#i-falta').addEventListener('change', listar);

/* ---------- navegação ---------- */
function abrir(a) { aba = a; $$('[data-aba]').forEach(b => b.setAttribute('aria-selected', b.dataset.aba === a)); $$('[data-tela]').forEach(s => s.hidden = s.dataset.tela !== a); }
$('.abas').addEventListener('click', e => { const b = e.target.closest('[data-aba]'); if (b) { abrir(b.dataset.aba); scrollTo(0, 0); } });
abrir('resumo');

/* ---------- janelas ---------- */
const dlg = $('#dlg');
dlg.addEventListener('click', e => { if (e.target.closest('[data-fechar]')) dlg.close(); });
function confirmar(titulo, texto, botao, fn) {
  dlg.innerHTML = `<h2>${titulo}</h2><p style="margin:12px 0 18px">${texto}</p><p class="aviso erro" data-geral role="alert" hidden></p><div class="pilha"><button class="btn" data-sim>${botao}</button><button class="btn discreto" data-fechar>Voltar</button></div>`;
  $('[data-sim]', dlg).onclick = e => ocupado(e.currentTarget, async () => { const r = await fn(); if (r.ok) dlg.close(); else if (dlg.open) geral(dlg, r.msg); });
  dlg.showModal();
}
$('#l-inscritos').addEventListener('click', e => {
  const pg = D.inscricoes.find(x => x.id == e.target.dataset.pago);
  if (pg) { const go = v => acao('virada_admin_pago', { p_id: pg.id, p_pago: v }, v ? 'Pagamento confirmado.' : 'Pagamento desmarcado.');
    if (pg.pago_em) return confirmar('Desmarcar pagamento?', `<strong>${esc(pg.nome)}</strong> volta a aparecer como falta confirmar.`, 'DESMARCAR', () => go(false));
    return ocupado(e.target, async () => { const r = await go(true); if (!r.ok) toast(r.msg); }); }
  const c = e.target.dataset.cancelar, ed = e.target.dataset.editar, i = D.inscricoes.find(x => x.id == (c || ed)); if (!i || !(c || ed)) return;
  if (c) return confirmar('Cancelar inscrição?', `A vaga de <strong>${esc(i.nome)}</strong> será liberada. O cancelamento fica registrado.`, 'CANCELAR INSCRIÇÃO', () => acao('virada_admin_cancelar', { p_id: i.id }, 'Inscrição cancelada e vaga liberada.'));
  const cust = !REFRIS.includes(i.refrigerante);
  dlg.innerHTML = `<h2 style="margin-bottom:16px">Editar inscrição</h2><form><div class="campo"><label for="x1">Nome completo</label><input type="text" id="x1" name="nome" maxlength="80" value="${esc(i.nome)}"></div><div class="campo"><label for="x2">Telefone</label><input type="tel" id="x2" name="telefone" value="${telFmt(i.telefone)}"></div>
   <div class="campo"><label for="x3">Carne</label><select id="x3" name="carne">${Object.entries(CARNES).map(([k, n]) => `<option value="${k}" ${k === i.carne ? 'selected' : ''}>${n}</option>`).join('')}</select></div>
   <div class="campo"><label for="x4">Refrigerante</label><select id="x4" name="refrigerante">${[...REFRIS, 'Outro'].map(r => `<option ${r === (cust ? 'Outro' : i.refrigerante) ? 'selected' : ''}>${r}</option>`).join('')}</select></div>
   <div class="campo" id="x-outro" ${cust ? '' : 'hidden'}><label for="x5">Qual refrigerante?</label><input type="text" id="x5" name="refrigerante_outro" maxlength="40" value="${cust ? esc(i.refrigerante) : ''}"></div>
   <p class="dica">Código de cancelamento: <strong>${esc(i.codigo)}</strong></p><p class="aviso erro" data-geral role="alert" hidden></p><div class="pilha"><button class="btn">SALVAR</button><button type="button" class="btn discreto" data-fechar>Voltar</button></div></form>`;
  const f = $('form', dlg); mascaraTel(f.telefone); f.refrigerante.onchange = () => $('#x-outro').hidden = f.refrigerante.value !== 'Outro';
  f.onsubmit = ev => { ev.preventDefault(); geral(f); ocupado($('.btn', f), async () => { const r = await acao('virada_admin_editar', { p_id: i.id, p: Object.fromEntries(new FormData(f)) }, 'Dados atualizados.'); if (r.ok) dlg.close(); else if (dlg.open) geral(f, r.msg); }); };
  dlg.showModal();
});
$('#l-espera').addEventListener('click', e => {
  const t = e.target; if (t.dataset.chamar) { acao('virada_admin_espera', { p_id: +t.dataset.chamar, p_acao: 'chamado' }, 'Marcado como chamado.'); return; }
  if (!t.dataset.esp) return; const p = D.espera.find(x => x.id == t.dataset.id), go = () => acao('virada_admin_espera', { p_id: p.id, p_acao: t.dataset.esp }, 'Lista atualizada.');
  t.dataset.esp === 'removido' ? confirmar('Remover da lista?', `<strong>${esc(p.nome)}</strong> sai da lista de espera.`, 'REMOVER', go) : go();
});

$('#limpar').onclick = () => confirmar('Limpar canceladas?', 'Elas somem do painel e do Excel. As inscrições ativas não mudam.', 'LIMPAR', () => acao('virada_admin_limpar_canceladas', {}, 'Canceladas limpas.'));

/* ---------- ajustes ---------- */
const fc = $('#f-config');
fc.addEventListener('input', () => fc.dataset.sujo = 1);
fc.addEventListener('submit', e => { e.preventDefault(); geral(fc);
  const p = Object.fromEntries(new FormData(fc));
  const go = async () => { const r = await acao('virada_admin_config', { p }, 'Ajustes salvos.'); if (r.ok) { delete fc.dataset.sujo; desenhar(); } else geral(fc, r.msg); return r; };
  ocupado($('button', fc), go);
});
function mostrarLink(nome, cod) {
  const u = location.origin + location.pathname + '#acesso=' + cod;
  dlg.innerHTML = `<h2>Link de acesso</h2><p style="margin:12px 0">Envie este link somente para <strong>${esc(nome)}</strong>. Ele serve uma única vez, para criar a senha, e vence em 7 dias.</p><p class="aviso" style="overflow-wrap:anywhere;font-size:.88rem">${esc(u)}</p><div class="pilha"><button class="btn" data-copiar>COPIAR LINK</button><button class="btn discreto" data-fechar>Fechar</button></div>`;
  $('[data-copiar]', dlg).onclick = async () => { try { await navigator.clipboard.writeText(u); toast('Link copiado.'); } catch { toast('Selecione e copie o link na tela.'); } };
  if (!dlg.open) dlg.showModal();
}
const fp = $('#f-pix');
fp.addEventListener('input', () => fp.dataset.sujo = 1);
fp.addEventListener('submit', e => { e.preventDefault(); geral(fp); ocupado($('button', fp), async () => { const r = await acao('virada_admin_pix', { p_chave: $('#chave_pix').value }, 'Chave Pix salva.'); if (r.ok) { delete fp.dataset.sujo; desenhar(); } else geral(fp, r.msg); }); });
$('#l-admins').addEventListener('click', e => { const t = e.target, a = D?.admins.find(x => x.id == t.dataset.id); if (!t.dataset.adm) return;
  ocupado(t, async () => { const r = await acao('virada_admin_acesso', { p_acao: 'link', p_id: a.id }); r.ok ? mostrarLink(a.nome, r.codigo) : toast(r.msg); }); });

/* ---------- convidados ---------- */
const MSG = `A paz do Senhor! Aqui é Eltinho e Day.

Queremos passar a virada do ano com você na *Virada com o DEEP 2027*, de 31/12 a 01/01, depois do culto na Fonte de Vida.

Sua entrada já está liberada. Abra o link e digite este número de WhatsApp, {numero}:
{link}

São só 60 vagas. O convite é pessoal, por favor não repasse.`;
const convite = g => { let m = D.config.mensagem_convite || MSG; if (!m.includes('{link}')) m += '\n\n{link}'; return `https://wa.me/55${g.telefone}?text=` + encodeURIComponent(m.replaceAll('{numero}', telFmt(g.telefone)).replaceAll('{nome}', g.nome === 'Sem nome' ? '' : g.nome.split(' ')[0]).replaceAll('{link}', PUBLICO)); };
const inscrito = g => D.inscricoes.some(i => i.situacao === 'ativa' && i.telefone === g.telefone);
const marcarConvite = (g, v = true) => acao('virada_admin_convidados', { p_acao: 'convite', p: { id: g.id, enviado: v } });
function convidados() {
  const semConvite = D.convidados.filter(g => !g.convite_em && !inscrito(g));
  $('#b-convite').hidden = !D.convidados.length; $('#c-comecar').hidden = !semConvite.length;
  $('#c-falta').innerHTML = semConvite.length ? `<strong>${semConvite.length}</strong> ${semConvite.length === 1 ? 'pessoa ainda não recebeu' : 'pessoas ainda não receberam'}.` : 'Todos já receberam o convite.';
  if (document.activeElement !== $('#c-texto') && !$('#f-msg').dataset.sujo) $('#c-texto').value = D.config.mensagem_convite || MSG;
  const ins = new Set(D.inscricoes.filter(i => i.situacao === 'ativa').map(i => i.telefone)), q = $('#g-busca').value.trim(), dig = q.replace(/\D/g, ''), falta = $('#g-falta').checked;
  const tot = D.convidados.length, ja = D.convidados.filter(g => ins.has(g.telefone)).length;
  $('#g-total').innerHTML = `<strong>${tot}</strong> ${tot === 1 ? 'convidado' : 'convidados'} na lista. <strong>${ja}</strong> já se ${ja === 1 ? 'inscreveu' : 'inscreveram'}.`;
  $('#l-convidados').innerHTML = D.convidados.filter(g => (!falta || !ins.has(g.telefone)) && (!q || plano(g.nome).includes(plano(q)) || (dig.length > 1 && g.telefone.includes(dig)))).map(g => `<div class="pessoa"><div><div class="nome">${esc(g.nome)}</div><div class="dica">${telFmt(g.telefone)}${ins.has(g.telefone) ? ' · <span class="sel">Inscrito</span>' : ''}${g.convite_em ? `<br>Convite aberto em ${quando(g.convite_em)}` : ''}</div></div><div class="acoes">${ins.has(g.telefone) ? '' : `<a class="mini ${g.convite_em ? '' : 'lj'}" data-convite="${g.id}" target="_blank" rel="noopener" href="${esc(convite(g))}">${g.convite_em ? 'Enviar de novo' : 'Enviar convite'}</a>`}<button class="mini" data-corrigir="${g.id}">Corrigir</button><button class="mini" data-tirar="${g.id}">Tirar</button></div></div>`).join('') || vazio(tot ? 'Ninguém encontrado.' : 'Sua lista ainda está vazia.');
}
$('#l-convidados').addEventListener('click', e => { const g = D.convidados.find(x => x.id == e.target.dataset.convite); if (g) setTimeout(() => marcarConvite(g), 300); });
$('#f-msg').addEventListener('input', () => $('#f-msg').dataset.sujo = 1);
$('#f-msg').addEventListener('submit', e => { e.preventDefault(); const f = e.currentTarget; ocupado($('button', f), async () => { const t = $('#c-texto').value.trim(), r = await acao('virada_admin_convidados', { p_acao: 'mensagem', p: { texto: t === MSG ? '' : t } }, 'Mensagem salva.'); if (r.ok) delete f.dataset.sujo; else toast(r.msg); }); });
/* um por um: abre a conversa, você envia, volta e toca no próximo */
let pulados = new Set();
function proximo() {
  const fila = D.convidados.filter(g => !g.convite_em && !inscrito(g) && !pulados.has(g.id)), g = fila[0];
  if (!g) { dlg.innerHTML = `<h2>Convites prontos</h2><p style="margin:12px 0 18px">${pulados.size ? `${pulados.size} ${pulados.size === 1 ? 'pessoa ficou' : 'pessoas ficaram'} para depois.` : 'Você passou por todas as pessoas da lista.'}</p><button class="btn" data-fechar>FECHAR</button>`; return; }
  dlg.innerHTML = `<p class="dica">${fila.length === 1 ? 'Falta 1 pessoa' : `Faltam ${fila.length} pessoas`}</p><h2 style="margin:6px 0">${esc(g.nome)}</h2><p style="margin-bottom:18px">${telFmt(g.telefone)}</p><div class="pilha"><a class="btn" data-abrir target="_blank" rel="noopener" href="${esc(convite(g))}">ABRIR NO WHATSAPP</a><button class="btn discreto" data-pular>Pular esta pessoa</button><button class="btn discreto" data-fechar>Parar por agora</button></div><p class="dica" style="margin-top:14px">Envie a mensagem no WhatsApp e volte aqui: a próxima pessoa já vai estar pronta.</p>`;
  $('[data-abrir]', dlg).onclick = () => setTimeout(async () => { pulados.add(g.id); proximo(); const r = await marcarConvite(g); if (r.ok) pulados.delete(g.id); }, 500);
  $('[data-pular]', dlg).onclick = () => { pulados.add(g.id); proximo(); };
}
$('#c-comecar').onclick = () => { pulados = new Set(); proximo(); dlg.showModal(); };
$('#g-busca').addEventListener('input', convidados); $('#g-falta').addEventListener('change', convidados);
$('#l-convidados').addEventListener('click', e => { const g = D.convidados.find(x => x.id == e.target.dataset.corrigir); if (!g) return;
  dlg.innerHTML = `<h2 style="margin-bottom:16px">Corrigir convidado</h2><form><div class="campo"><label for="k1">Nome</label><input type="text" id="k1" name="nome" maxlength="80" value="${esc(g.nome)}"></div><div class="campo"><label for="k2">WhatsApp com DDD</label><input type="tel" id="k2" name="telefone" inputmode="numeric" value="${telFmt(g.telefone)}"></div><p class="aviso erro" data-geral role="alert" hidden></p><div class="pilha"><button class="btn">SALVAR</button><button type="button" class="btn discreto" data-fechar>Voltar</button></div></form>`;
  const f = $('form', dlg); mascaraTel(f.telefone);
  f.onsubmit = ev => { ev.preventDefault(); geral(f); ocupado($('.btn', f), async () => { const r = await acao('virada_admin_convidado_editar', { p_id: g.id, p_nome: f.nome.value, p_telefone: f.telefone.value }, 'Convidado corrigido.'); if (r.ok) dlg.close(); else if (dlg.open) geral(f, r.msg); }); };
  dlg.showModal(); });
$('#l-convidados').addEventListener('click', e => { const g = D.convidados.find(x => x.id == e.target.dataset.tirar); if (!g) return;
  confirmar('Tirar da lista?', `<strong>${esc(g.nome)}</strong> não poderá mais entrar na página. Se já estiver inscrito, a inscrição continua até você cancelar.`, 'TIRAR DA LISTA', () => acao('virada_admin_convidados', { p_acao: 'remover', p: { id: g.id } }, 'Convidado removido.')); });
function previa({ bons, ruins }) {
  if (!bons.length && !ruins.length) return toast('Não encontrei nenhuma pessoa nessa lista.');
  const jaTem = new Map(D.convidados.map(g => [g.telefone, g.nome]));
  const linha = x => `<div class="linha"><input type="text" aria-label="Nome" placeholder="Nome (opcional)" maxlength="80" value="${esc(x.nome)}"><input type="tel" aria-label="Telefone" inputmode="numeric" placeholder="(27) 99999-9999" value="${esc(arrumarTel(x.telefone) ? telFmt(arrumarTel(x.telefone).tel) : x.telefone)}"><button type="button" aria-label="Tirar esta pessoa">×</button><small></small></div>`;
  dlg.innerHTML = `<h2>Confira e corrija</h2><p style="margin-top:10px">Toque no nome ou no número para arrumar. O × tira a pessoa.</p><p class="aviso" id="pv-total" style="margin:12px 0 0"></p><div class="linhas">${[...ruins, ...bons].map(linha).join('')}</div><p class="aviso erro" data-geral role="alert" hidden></p><div class="pilha"><button class="btn" data-sim></button><button class="btn discreto" data-fechar>Voltar</button></div>`;
  const s = $('[data-sim]', dlg), cx = $('.linhas', dlg);
  const ver = () => { const vistos = new Set(), boas = []; let faltam = 0;
    for (const l of $$('.linha', dlg)) { const [n, t] = $$('input', l), nome = n.value.trim().replace(/\s+/g, ' '), a = arrumarTel(t.value), m = $('small', l); let e = '', ok = '';
      if (!t.value.trim()) e = 'Falta o número'; else if (!a) e = 'Número incompleto: use DDD + 9 dígitos'; else if (vistos.has(a.tel)) e = 'Número repetido nesta lista';
      if (!e) { vistos.add(a.tel); boas.push({ l, nome, telefone: a.tel }); if (jaTem.has(a.tel)) ok = `Já está na lista como ${jaTem.get(a.tel)}.${nome ? ' O nome será trocado.' : ''}`; else if (!nome) ok = 'Sem nome: tudo bem, o número já libera a entrada.'; } else faltam++;
      l.classList.toggle('falta', !!e); m.textContent = e || ok; m.className = ok ? 'ok' : ''; }
    $('#pv-total').innerHTML = `<strong>${boas.length}</strong> ${boas.length === 1 ? 'pronta' : 'prontas'} para salvar${faltam ? `. <strong>${faltam}</strong> para corrigir (em vermelho).` : '.'}`;
    s.textContent = boas.length === 1 ? 'SALVAR 1 PESSOA' : `SALVAR ${boas.length} PESSOAS`; s.disabled = !boas.length; return { boas, faltam }; };
  cx.addEventListener('input', ver); cx.addEventListener('focusout', e => { if (e.target.type === 'tel') { const a = arrumarTel(e.target.value); if (a) e.target.value = telFmt(a.tel); } });
  cx.addEventListener('click', e => { if (e.target.closest('button')) { e.target.closest('.linha').remove(); $$('.linha', dlg).length ? ver() : dlg.close(); } });
  s.onclick = async () => { const { boas } = ver(); s.disabled = true;
    const r = await acao('virada_admin_convidados', { p_acao: 'adicionar', p: boas.map(({ nome, telefone }) => ({ nome, telefone })) });
    if (!r.ok) { if (dlg.open) { geral(dlg, r.msg); ver(); } return; }
    toast(`${r.salvos} ${r.salvos === 1 ? 'pessoa salva' : 'pessoas salvas'} na lista.`); $('#g-texto').value = '';
    boas.forEach(b => { jaTem.set(b.telefone, b.nome); b.l.remove(); }); $$('.linha', dlg).length ? ver() : dlg.close(); };
  ver(); dlg.showModal();
}
$('#g-conferir').onclick = () => previa(lerLista($('#g-texto').value));
$('#g-arquivo').onchange = async e => { const f = e.target.files[0]; e.target.value = ''; if (!f) return; try { previa(await lerArquivo(f)); } catch (er) { console.error(er); toast('Não consegui ler esse arquivo. Tente colar a lista.'); } };
if (navigator.contacts?.select) { $('#g-agenda').hidden = false; $('#g-agenda').onclick = async () => { try { const c = await navigator.contacts.select(['name', 'tel'], { multiple: true }); if (c.length) previa(lerContatos(c)); } catch { toast('Não foi possível abrir a agenda. Cole a lista ou envie um arquivo.'); } }; }

/* ---------- excel ---------- */
const exportar = (botao, ext, tipo, gerar) => $(botao).onclick = e => ocupado(e.currentTarget, async () => {
  try {
    await carregar(); if (!D) return; const b = await gerar(dados());
    const nome = `Virada DEEP 2027 - ${new Date().toLocaleDateString('pt-BR').replace(/\//g, '-')}.${ext}`;
    arquivo = new File([b], nome, { type: tipo });
    const a = document.createElement('a'); a.href = URL.createObjectURL(arquivo); a.download = nome; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 60000);
    const c = $('#excel-enviar'), rot = ext === 'pdf' ? 'PDF' : 'Excel'; c.hidden = !navigator.canShare?.({ files: [arquivo] }); c.textContent = `Compartilhar o ${rot} (WhatsApp e outros)`; toast(`${rot} gerado. Veja nos downloads do aparelho.`);
  } catch (er) { console.error(er); toast('Não foi possível gerar o arquivo. Tente de novo.'); }
});
exportar('#excel', 'xlsx', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', gerarExcel);
exportar('#pdf', 'pdf', 'application/pdf', gerarPdf);
$('#excel-enviar').onclick = () => navigator.share({ files: [arquivo] }).catch(() => { });

/* ---------- início ---------- */
async function inicio() {
  codigo = (location.hash.match(/^#acesso=([0-9a-f]{40})$/) || [])[1];
  if (codigo) {
    const r = await rpc('virada_admin_ativar', { p_codigo: codigo, p_senha: null });
    if (r.ok) { tela('ativar'); $('#a-usuario').value = r.usuario; $('#a-quem').innerHTML = `Olá, <strong>${esc(r.nome)}</strong>! Seu usuário para entrar é <strong>${esc(r.usuario)}</strong>. Agora escolha uma senha.`; return; }
    if (!sessao) { tela('login'); return geral($('#f-login'), r.msg); }
  }
  sessao ? carregar() : tela('login');
}
inicio();
window.addEventListener('hashchange', inicio);
setInterval(() => { if (sessao && !document.hidden) carregar(); }, 5000);
document.addEventListener('visibilitychange', () => { if (sessao && !document.hidden) carregar(); });
