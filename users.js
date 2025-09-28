
import { $, $$, createToast, uid, hashPin } from './utils.js';
import { getAll, set, del } from './idb.js';

let isAdmin = false;
export function setIsAdmin(v){ isAdmin = v; }

export async function listUsers(render){
  const users = await getAll('users');
  users.sort((a,b)=> a.nombre.localeCompare(b.nombre));
  render(users);
}

export function renderUserRow(u){
  const tr = document.createElement('tr');
  tr.innerHTML = `<td>${u.nombre}</td><td>${u.email||''}</td><td>${u.rol}</td>
  <td class="right"><button class="btn" data-act="edit">Editar</button></td>`;
  tr.querySelector('[data-act="edit"]').onclick = ()=> openUserForm(u);
  return tr;
}

export function openUserForm(u){
  const user = u || {id:crypto.randomUUID(), nombre:'', email:'', rol:'Analista', pinHash:'', salt:crypto.getRandomValues(new Uint8Array(12)).reduce((a,b)=>a+b.toString(16).padStart(2,'0'),'')};
  const c = $('#user-form');
  c.innerHTML = `
    <div><label>Nombre</label><input id="u-nombre" value="${user.nombre}"></div>
    <div><label>Email</label><input id="u-email" value="${user.email||''}"></div>
    <div><label>Rol</label>
      <select id="u-rol">
        ${['Analista','Revisor','Aprobador','Admin'].map(r => `<option ${user.rol===r?'selected':''}>${r}</option>`).join('')}
      </select>
    </div>
    <div><label>Nuevo PIN (4-8 dígitos)</label><input id="u-pin" type="password" placeholder="${u?'(opcional)':''}"></div>
    <div class="flex right gap-2" style="grid-column:1/-1">
      ${u?'<button class="btn danger" id="u-del">Borrar</button>':''}
      <button class="btn" id="u-cancel">Cancelar</button>
      <button class="btn primary" id="u-ok">Guardar</button>
    </div>
  `;
  $('#u-cancel').onclick = ()=> c.innerHTML='';
  $('#u-ok').onclick = async ()=>{
    user.nombre = $('#u-nombre').value.trim();
    if (!user.nombre){ createToast('Nombre requerido'); return; }
    user.email = $('#u-email').value.trim();
    user.rol = $('#u-rol').value;
    const pin = $('#u-pin').value.trim();
    if (pin){
      user.salt = user.salt || crypto.getRandomValues(new Uint8Array(12)).reduce((a,b)=>a+b.toString(16).padStart(2,'0'),'');
      user.pinHash = await hashPin(pin, user.salt);
    }
    await set('users', user);
    document.dispatchEvent(new CustomEvent('users:changed'));
    c.innerHTML='';
  };
  if (u){
    $('#u-del').onclick = async ()=>{
      if (!confirm('¿Borrar usuario?')) return;
      await del('users', user.id);
      document.dispatchEvent(new CustomEvent('users:changed'));
      c.innerHTML='';
    };
  }
}
