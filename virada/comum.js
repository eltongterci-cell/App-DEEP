'use strict';
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const CARNES = { bovina: 'Carne bovina', frango: 'Frango', linguica: 'Linguiça' };
const REFRIS = ['Coca-Cola', 'Pepsi', 'Guaraná', 'Fanta Laranja', 'Sprite'];
const EVENTO = { nome: 'VIRADA COM O DEEP 2027', data: '31 de dezembro de 2026 a 1º de janeiro de 2027' };

const rpc = (fn, corpo) => chamar(VIRADA.api + fn, corpo);
async function chamar(url, corpo = {}) {
  const c = new AbortController(), t = setTimeout(() => c.abort(), 15000);
  try {
    const r = await fetch(url, { method: 'POST', signal: c.signal, cache: 'no-store', keepalive: true,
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
const reais = cent => 'R$ ' + (cent / 100).toFixed(2).replace('.', ',');
/* Pix copia e cola (padrão BR Code do Banco Central) */
function pixCodigo(chave, centavos, id = 'VIRADADEEP2027') {
  const t = (id, v) => id + String(v.length).padStart(2, '0') + v;
  const s = t('00', '01') + t('26', t('00', 'br.gov.bcb.pix') + t('01', chave)) + t('52', '0000') + t('53', '986') + t('54', (centavos / 100).toFixed(2)) + t('58', 'BR') + t('59', 'ELTON GOMES TERCI') + t('60', 'VILA VELHA') + t('62', t('05', id)) + '6304';
  let k = 0xFFFF; for (const x of s) { k ^= x.charCodeAt(0) << 8; for (let i = 0; i < 8; i++) k = k & 0x8000 ? (k << 1) ^ 0x1021 : k << 1; k &= 0xFFFF; }
  return s + k.toString(16).toUpperCase().padStart(4, '0');
}
