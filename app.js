
import { $, $$, createToast } from './utils.js';
import { getAll, set } from './idb.js';
import { listEntries, renderEntryRow, openEntryForm, setCurrentUser as entriesSetUser } from './entries.js';
import { listInventory, renderInvRow, openInvForm, setIsAdmin as invSetAdmin } from './inventory.js';
import { listUsers, renderUserRow, openUserForm, setIsAdmin as usersSetAdmin } from './users.js';
import { initSettings } from './settings.js';
import { initDashboard, setCurrentUser as dashSetUser, refreshKPIs } from './dashboard.js';

let currentUser = null;

function setActiveTab(tab){
  $$('.tab').forEach(b => b.classList.toggle('active', b.dataset.tab===tab));
  $$('.panel').forEach(p => p.classList.toggle('active', p.id === 'panel-'+tab));
  if (tab==='bitacora') refreshEntries();
  if (tab==='inventario') refreshInv();
  if (tab==='usuarios') refreshUsers();
  if (tab==='dashboard') refreshKPIs();
}

async function refreshEntries(){
  await listEntries(entries => {
    const container = $('#entry-list');
    container.innerHTML = '';
    entries.forEach(e => container.appendChild(renderEntryRow(e)));
  });
}
async function refreshInv(){
  await listInventory(items => {
    const container = $('#inv-list');
    container.innerHTML = '';
    items.forEach(i => container.appendChild(renderInvRow(i)));
  });
}
async function refreshUsers(){
  await listUsers(users => {
    const container = $('#user-list');
    container.innerHTML = '';
    users.forEach(u => container.appendChild(renderUserRow(u)));
  });
}

function applyRoleUI(){
  const isAdmin = currentUser?.rol === 'Admin';
  invSetAdmin(isAdmin); usersSetAdmin(isAdmin);
  $$('.admin-only').forEach(el => {
    el.classList.toggle('hide', !isAdmin && el.tagName!=='BUTTON'); // hide labels/sections
    if (el.classList.contains('tab')) el.style.display = isAdmin ? '' : 'none';
  });
  $('#currentUser').textContent = currentUser ? `${currentUser.nombre} (${currentUser.rol})` : 'Invitado';
  entriesSetUser(currentUser); dashSetUser(currentUser);
}

function openLogin(){ $('#loginModal').classList.add('open'); }
function closeLogin(){ $('#loginModal').classList.remove('open'); }

async function initLogin(){
  const modal = $('#loginModal');
  const sel = $('#login-user');
  const users = await getAll('users');
  sel.innerHTML = users.map(u=>`<option value="${u.id}">${u.nombre} (${u.rol})</option>`).join('');
  $('#login-ok').onclick = async ()=>{
    const id = sel.value;
    const pin = $('#login-pin').value.trim();
    const u = users.find(x=>x.id===id);
    if (!u){ createToast('Selecciona usuario'); return; }
    const enc = new TextEncoder();
    const hash = await crypto.subtle.digest('SHA-256', enc.encode(u.salt + pin));
    const hex = [...new Uint8Array(hash)].map(b=>b.toString(16).padStart(2,'0')).join('');
    if (hex !== u.pinHash){ createToast('PIN inválido'); return; }
    currentUser = u;
    closeLogin();
    applyRoleUI();
  };
  $('#login-cancel').onclick = ()=>{
    currentUser = null;
    closeLogin();
    applyRoleUI();
  };
}

function initTabs(){
  $$('.tab').forEach(b => {
    b.addEventListener('click', ()=> setActiveTab(b.dataset.tab));
  });
}

function initBitacora(){
  $('#btn-new-entry').onclick = ()=> openEntryForm(null);
  document.addEventListener('entries:changed', refreshEntries);
}

function initInv(){
  $('#inv-show-form').addEventListener('change', (e)=>{
    if (e.target.checked) openInvForm(null);
    else $('#inv-form').classList.add('hide');
  });
  document.addEventListener('inventory:changed', refreshInv);
}

async function ensureDemoUsers(){
  const curr = await getAll('users');
  if (curr.length===0){
    const salt = crypto.getRandomValues(new Uint8Array(12)).reduce((a,b)=>a+b.toString(16).padStart(2,'0'),'');
    const enc = new TextEncoder();
    const pin = '1234';
    const hashBuf = await crypto.subtle.digest('SHA-256', enc.encode(salt + pin));
    const pinHash = [...new Uint8Array(hashBuf)].map(b=>b.toString(16).padStart(2,'0')).join('');
    await set('users', {id:'u-admin', nombre:'Admin', email:'', rol:'Admin', pinHash, salt});
    await set('users', {id:'u-ana', nombre:'Ana', email:'', rol:'Analista', pinHash, salt});
    await set('users', {id:'u-rev', nombre:'Raúl', email:'', rol:'Revisor', pinHash, salt});
    await set('users', {id:'u-apr', nombre:'Sofía', email:'', rol:'Aprobador', pinHash, salt});
  }
}

async function main(){
  initTabs();
  initBitacora();
  initInv();
  initSettings();
  initDashboard();
  await ensureDemoUsers();
  await initLogin();
  const btnLogin = document.getElementById('btn-login'); if(btnLogin){ btnLogin.onclick = ()=> openLogin(); }
  applyRoleUI();
  setActiveTab('dashboard');
}

document.addEventListener('DOMContentLoaded', main);
