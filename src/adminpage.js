// The admin page: every account with its level and games played, and a button to make
// someone admin (or not). The database checks that you are an admin for both.
import * as account from './account.js?v=20261223132543';

const $ = id => document.getElementById(id);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
let users = [];

function say(text, kind = '') { $('msg').textContent = text; $('msg').className = 'msg ' + kind; }

function render() {
  const q = $('q').value.trim().toLowerCase();
  const list = users.filter(u => !q || (u.name || '').toLowerCase().includes(q) || (u.email || '').toLowerCase().includes(q));
  $('count').textContent = `${list.length} van ${users.length} spelers`;
  const me = account.state.user?.id;
  $('out').innerHTML = `<table><thead><tr><th>Speler</th><th class="hide">Sinds</th><th class="hide">Level</th><th class="hide">Potjes</th><th>Admin</th></tr></thead><tbody>${list.map(u => `
    <tr><td class="who"><b>${esc(u.name || '(geen naam)')} ${u.id === me ? '<span>(jij)</span>' : ''}</b><span>${esc(u.email)}</span></td>
    <td class="hide">${u.created_at ? new Date(u.created_at).toLocaleDateString('nl-NL') : ''}</td>
    <td class="hide">${u.max_level}</td><td class="hide">${u.games}</td>
    <td>${u.is_admin ? '<span class="tag">Admin</span> ' : ''}<button class="tbtn ${u.is_admin ? 'off' : ''}" data-id="${esc(u.id)}" data-on="${u.is_admin ? '0' : '1'}" ${u.is_admin && u.id === me ? 'disabled title="Je kunt jezelf niet weghalen"' : ''}>${u.is_admin ? 'Weghalen' : 'Maak admin'}</button></td></tr>`).join('')}</tbody></table>`;
}

$('out').addEventListener('click', async e => {
  const btn = e.target.closest('button[data-id]');
  if (!btn) return;
  const u = users.find(x => x.id === btn.dataset.id);
  const on = btn.dataset.on === '1';
  if (!confirm(on ? `${u.name || u.email} admin maken? Admins kunnen muziek voor iedereen uploaden en deze pagina gebruiken.` : `${u.name || u.email} is dan geen admin meer. Doorgaan?`)) return;
  btn.disabled = true;
  try {
    await account.setAdmin(u.id, on);
    u.is_admin = on;
    say(on ? `${u.name || u.email} is nu admin.` : `${u.name || u.email} is geen admin meer.`, 'good');
  } catch (err) { say(err.message, 'bad'); }
  render();
});
$('q').addEventListener('input', render);

(async () => {
  await account.init();
  if (!account.state.user) { $('out').innerHTML = '<p class="center">Log eerst in op <a href="./" style="color:var(--amber)">het startscherm</a> met een admin-account.</p>'; return; }
  try {
    users = await account.adminUsers();
  } catch (e) {
    // only a real "not an admin" from the database means that; anything else is shown as it is
    const notAdmin = /not an admin/i.test(e.message);
    $('out').innerHTML = notAdmin ? '<p class="center">Deze pagina is alleen voor admins.</p>'
      : `<p class="center">De lijst kon niet geladen worden (${esc(e.message)}). <a href="" style="color:var(--amber)">Probeer opnieuw</a></p>`;
    console.warn('admin_users', e);
    return;
  }
  $('q').hidden = false;
  render();
})();
