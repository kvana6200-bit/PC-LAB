import { ACCOUNT_API } from "./account-config.js";

const $ = (id) => document.getElementById(id);
const modal = $("accountModal");
const formView = $("accountFormView");
const profileView = $("accountProfileView");
const disconnected = $("accountDisconnected");
const form = $("accountForm");
const message = $("accountMessage");
const tokenKey = "fableStrikeSession";
let mode = "login";
let currentUser = null;
let friendRefreshTimer = null;

function apiReady(){ return Boolean(ACCOUNT_API && /^https:\/\//i.test(ACCOUNT_API)); }
function showMessage(text, error=false){ message.textContent=text; message.classList.toggle("error",error); }
function setMode(next){
  mode=next;
  $("accountLoginTab").classList.toggle("active",mode==="login");
  $("accountRegisterTab").classList.toggle("active",mode==="register");
  $("accountSubmit").textContent=mode==="login"?"ВОЙТИ":"СОЗДАТЬ АККАУНТ";
  $("accountPassword").autocomplete=mode==="login"?"current-password":"new-password";
  $("accountFormHint").textContent=mode==="login"?"Введи свой никнейм и пароль.":"Ник: 3–16 символов, латинские буквы, цифры и _. Пароль: от 8 символов.";
  showMessage("");
}
function showProfile(user){
  currentUser=user;
  startFriendPresence();
  formView.hidden=true;profileView.hidden=false;disconnected.hidden=true;
  $("accountName").textContent=user.username;
  $("accountStatus").textContent="АККАУНТ ПОДКЛЮЧЁН";
  $("accountAvatar").textContent=(user.username||"P").slice(0,1).toUpperCase();
  $("accountAvatarLarge").textContent=(user.username||"P").slice(0,1).toUpperCase();
  $("accountProfileName").textContent=user.username;
  $("accountWins").textContent=Number(user.wins)||0;
  $("accountKills").textContent=Number(user.kills)||0;
  $("accountLosses").textContent=Number(user.losses)||0;
}
function showGuest(){
  currentUser=null;
  stopFriendPresence();
  renderFriends([],[]);formView.hidden=false;profileView.hidden=true;
  $("accountName").textContent="ГОСТЬ";
  $("accountStatus").textContent="ВОЙТИ В АККАУНТ";
  $("accountAvatar").textContent="P";
  disconnected.hidden=apiReady();
}
async function request(path, options={}){
  const token=localStorage.getItem(tokenKey);
  const headers={"Content-Type":"application/json",...(options.headers||{})};
  if(token) headers.Authorization="Bearer "+token;
  const response=await fetch(ACCOUNT_API.replace(/\/$/,"")+path,{...options,headers});
  const data=await response.json().catch(()=>({error:"Сервер вернул некорректный ответ"}));
  if(!response.ok) throw new Error(data.error||"Ошибка сервера ("+response.status+")");
  return data;
}

const friendsModal=$("friendsModal");
function friendMessage(text,error=false){$("friendsMessage").textContent=text;$("friendsMessage").classList.toggle("error",error);}
function escapeText(value){return String(value??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));}
function friendRow(user,actions=""){
 const online=!!user.online;
 return '<div class="friend-row"><span class="friend-dot '+(online?'online':'')+'"></span><div class="friend-meta"><b>'+escapeText(user.username)+'</b><small>'+(online?'В СЕТИ':'НЕ В СЕТИ')+'</small></div><div class="friend-actions">'+actions+'</div></div>';
}
function renderFriends(friends=[],requests=[]){
 $("friendsCount").textContent=String(friends.length);
 const side=$("friendsSidebarList");
 side.innerHTML=friends.length?friends.slice(0,6).map(u=>'<div class="cs-friend"><i>'+escapeText((u.username||"?").slice(0,1).toUpperCase())+'</i><span>'+escapeText(u.username)+'<small>'+(u.online?'В СЕТИ':'НЕ В СЕТИ')+'</small></span></div>').join(""):'<div class="cs-friend"><i>+</i><span>НЕТ ДРУЗЕЙ<small>НАЙДИ ИГРОКОВ</small></span></div>';
 $("friendsFullList").innerHTML=friends.length?friends.map(u=>friendRow(u,'<button class="friend-action" data-friend-remove="'+escapeText(u.id)+'">УДАЛИТЬ</button>')).join(""):'<div class="friend-empty">Пока нет друзей.</div>';
 $("friendRequestsList").innerHTML=requests.length?requests.map(u=>friendRow({...u,online:false},'<button class="friend-action" data-friend-accept="'+escapeText(u.id)+'">ПРИНЯТЬ</button><button class="friend-action" data-friend-decline="'+escapeText(u.id)+'">ОТКЛОНИТЬ</button>')).join(""):'<div class="friend-empty">Новых заявок нет.</div>';
}
async function loadFriends(){
 if(!currentUser||!apiReady())return;
 try{const data=await request("/api/friends",{method:"GET"});renderFriends(data.friends||[],data.requests||[]);}
 catch(error){friendMessage(error.message,true);}
}
function startFriendPresence(){
 stopFriendPresence();if(!currentUser||!apiReady())return;
 const beat=()=>request("/api/presence",{method:"POST",body:"{}"}).then(loadFriends).catch(()=>{});
 beat();friendRefreshTimer=setInterval(beat,30000);
}
function stopFriendPresence(){if(friendRefreshTimer){clearInterval(friendRefreshTimer);friendRefreshTimer=null;}}
function openFriends(){friendsModal.classList.add("visible");friendsModal.setAttribute("aria-hidden","false");$("friendSearchInput").focus();loadFriends();}
function closeFriends(){friendsModal.classList.remove("visible");friendsModal.setAttribute("aria-hidden","true");}
$("friendsOpen").addEventListener("click",openFriends);
$("friendsClose").addEventListener("click",closeFriends);
friendsModal.addEventListener("click",e=>{if(e.target===friendsModal)closeFriends();});
$("friendSearchButton").addEventListener("click",async()=>{
 if(!currentUser){friendMessage("Сначала войди в аккаунт.",true);return;}
 const username=$("friendSearchInput").value.trim();
 if(!/^[A-Za-z0-9_]{3,16}$/.test(username)){friendMessage("Введи ник: 3–16 латинских букв, цифр или _.",true);return;}
 $("friendSearchResults").innerHTML='<div class="friend-empty">Поиск…</div>';
 try{const data=await request("/api/friends/search",{method:"POST",body:JSON.stringify({username})});
 $("friendSearchResults").innerHTML=data.user?friendRow(data.user,'<button class="friend-action" data-friend-add="'+escapeText(data.user.id)+'">ДОБАВИТЬ</button>'):'<div class="friend-empty">Игрок не найден.</div>';friendMessage("");
 }catch(error){friendMessage(error.message,true);}
});
document.addEventListener("click",async e=>{
 const add=e.target.closest("[data-friend-add]"),accept=e.target.closest("[data-friend-accept]"),decline=e.target.closest("[data-friend-decline]"),remove=e.target.closest("[data-friend-remove]");
 const button=add||accept||decline||remove;if(!button)return;
 const id=button.dataset.friendAdd||button.dataset.friendAccept||button.dataset.friendDecline||button.dataset.friendRemove;
 const action=add?"add":accept?"accept":decline?"decline":"remove";
 button.disabled=true;
 try{await request("/api/friends/"+action,{method:"POST",body:JSON.stringify({userId:id})});friendMessage(action==="add"?"Заявка отправлена.":action==="accept"?"Друг добавлен.":action==="decline"?"Заявка отклонена.":"Друг удалён.");await loadFriends();}
 catch(error){friendMessage(error.message,true);button.disabled=false;}
});

function openModal(){
  modal.classList.add("visible");modal.setAttribute("aria-hidden","false");
  if(!apiReady()) showMessage("Сервер пока не настроен. Интерфейс готов, но регистрация заработает после подключения Worker.",true);
  else if(!currentUser) $("accountUsername").focus();
}
function closeModal(){modal.classList.remove("visible");modal.setAttribute("aria-hidden","true");}
$("accountOpen").addEventListener("click",openModal);
$("accountClose").addEventListener("click",closeModal);
modal.addEventListener("click",e=>{if(e.target===modal)closeModal();});
document.addEventListener("keydown",e=>{if(e.key==="Escape"&&modal.classList.contains("visible"))closeModal();});
$("accountLoginTab").addEventListener("click",()=>setMode("login"));
$("accountRegisterTab").addEventListener("click",()=>setMode("register"));
form.addEventListener("submit",async e=>{
  e.preventDefault();
  if(!apiReady()){showMessage("Сначала нужно развернуть сервер аккаунтов и указать его адрес в src/account-config.js.",true);return;}
  const username=$("accountUsername").value.trim();
  const password=$("accountPassword").value;
  if(!/^[A-Za-z0-9_]{3,16}$/.test(username)){showMessage("Никнейм должен содержать 3–16 латинских букв, цифр или _.",true);return;}
  if(password.length<8||password.length>128){showMessage("Пароль должен содержать от 8 до 128 символов.",true);return;}
  const submit=$("accountSubmit");submit.disabled=true;showMessage(mode==="login"?"Выполняется вход…":"Создаём аккаунт…");
  try{
    const data=await request(mode==="login"?"/api/login":"/api/register",{method:"POST",body:JSON.stringify({username,password})});
    if(!data.token||!data.user)throw new Error("Сервер не вернул данные аккаунта");
    localStorage.setItem(tokenKey,data.token);showProfile(data.user);showMessage("Готово. Аккаунт подключён.");
    $("accountPassword").value="";
  }catch(error){showMessage(error.message||"Не удалось подключиться.",true);}
  finally{submit.disabled=false;}
});
$("accountLogout").addEventListener("click",async()=>{
  try{if(apiReady())await request("/api/logout",{method:"POST",body:"{}"});}catch{}
  localStorage.removeItem(tokenKey);showGuest();setMode("login");showMessage("Ты вышел из аккаунта.");
});
async function restoreSession(){
  showGuest();setMode("login");
  if(!apiReady())return;
  const token=localStorage.getItem(tokenKey);if(!token)return;
  try{const data=await request("/api/me",{method:"GET"});if(data.user){showProfile(data.user);await loadFriends();}else localStorage.removeItem(tokenKey);}
  catch{localStorage.removeItem(tokenKey);}
}
restoreSession();
