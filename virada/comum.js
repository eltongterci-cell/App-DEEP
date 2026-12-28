'use strict';
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const CARNES = { bovina: 'Carne bovina', frango: 'Frango', linguica: 'Linguiça' };
const REFRIS = ['Coca-Cola', 'Pepsi', 'Guaraná', 'Fanta Laranja', 'Sprite'];
const EVENTO = { nome: 'VIRADA COM O DEEP 2027', data: '31 de dezembro de 2026 a 1º de janeiro de 2027' };

async function rpc(fn, corpo = {}) {
  const c = new AbortController(), t = setTimeout(() => c.abort(), 15000);
  try {
    const r = await fetch(VIRADA.api + fn, { method: 'POST', signal: c.signal, cache: 'no-store', keepalive: true,
      headers: { apikey: VIRADA.chave, 'Content-Type': 'application/json' }, body: JSON.stringify(corpo) });
    if (!r.ok) throw new Error(r.status);
    return await r.json();
  } catch (e) {
    return { ok: false, erro: 'rede', msg: 'Não foi possível conectar. Verifique sua internet e tente de novo.' };
  } finally { clearTimeout(t); }
}
function telDigitos(v) { let d = String(v || '').replace(/\D/g, ''); if (d.length > 11 && d.startsWith('55')) d = d.slice(2); return d.slice(0, 11); }
function telFmt(v) {
  const d = telDigitos(v);
  if (d.length < 3) return d;
  if (d.length < 8) return `(${d.slice(0, 2)}) ${d.slice(2)}`;
  return `(${d.slice(0, 2)}) ${d.slice(2, 7)}-${d.slice(7)}`;
}
const telOk = v => /^[1-9]\d9\d{8}$/.test(telDigitos(v));
const nomeOk = v => /^[^\d<>]{2,} [^\d<>]{2,}$/.test(String(v).trim().replace(/\s+/g, ' '));
function mascaraTel(el) { el.addEventListener('input', () => { if (el.selectionStart === el.value.length) el.value = telFmt(el.value); }); el.addEventListener('blur', () => { el.value = telFmt(el.value); }); }
const quando = s => new Date(s).toLocaleString('pt-BR', { timeZone: 'America/Sao_Paulo', day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' });
const guarda = {
  ler(k) { try { return JSON.parse(localStorage.getItem('virada2027:' + k)); } catch { return null; } },
  gravar(k, v) { try { v == null ? localStorage.removeItem('virada2027:' + k) : localStorage.setItem('virada2027:' + k, JSON.stringify(v)); } catch { } }
};
async function ocupado(btn, fn) {
  if (btn.disabled) return; btn.disabled = true; btn.setAttribute('aria-busy', 'true');
  try { return await fn(); } finally { btn.disabled = false; btn.removeAttribute('aria-busy'); }
}
