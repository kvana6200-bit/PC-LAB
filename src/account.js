import { ACCOUNT_API } from "./account-config.js";

const $ = id => document.getElementById(id);
const modal = $("accountModal"), formView = $("accountFormView"), profileView = $("accountProfileView");
const disconnected = $("accountDisconnected"), form = $("accountForm"), message = $("accountMessage");
const tokenKey = "fableStrikeSession";
let mode = "login", currentUser = null, friendRefreshTimer = null, duelRefreshTimer = null, duelsInitialized = false;
const friendsModal=$("friendsModal"), profileModal=$("playerProfileModal");
const joinedDuels=(()=>{try{return new Set(JSON.parse(localStorage.getItem("fableJoinedDuels")||"[]"));}catch{return new Set();}})();
function saveJoinedDuels(){try{localStorage.setItem("fableJoinedDuels",JSON.stringify([...joinedDuels]));}catch{}}

function apiReady(){return Boolean(ACCOUNT_API&&/^https:\/\//i.test(ACCOUNT_API));}
function showMessage(text,error=false){message.textContent=text;message.classList.toggle("error",error);}
function friendMessage(text,error=false){$("friendsMessage").textContent=text;$("friendsMessage").classList.toggle("error",error);}
function escapeText(value){return String(value??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));}
function formatDate(value){if(!value)return "—";const d=new Date(Number(value)*1000);return Number.isNaN(d.getTime())?"—":d.toLocaleDateString("ru-RU",{day:"2-digit",month:"long",year:"numeric"});}
async function request(path,options={}){
 const token=localStorage.getItem(tokenKey),headers={"Content-Type":"application/json",...(options.headers||{})};
 if(token)headers.Authorization="Bearer "+token;
 const response=await fetch(ACCOUNT_API.replace(/\/$/,"")+path,{...options,headers});
 const data=await response.json().catch(()=>({error:"Сервер вернул некорректный ответ"}));
 if(!response.ok)throw new Error(data.error||"Ошибка сервера ("+response.status+")");
 return data;
}
function setMode(next){
 mode=next;$("accountLoginTab").classList.toggle("active",mode==="login");$("accountRegisterTab").classList.toggle("active",mode==="register");
 $("accountSubmit").textContent=mode==="login"?"ВОЙТИ":"СОЗДАТЬ АККАУНТ";
 $("accountPassword").autocomplete=mode==="login"?"current-password":"new-password";
 $("accountFormHint").textContent=mode==="login"?"Введи свой никнейм и пароль.":"Ник: 3–16 символов, латинские буквы, цифры и _. Пароль: от 8 символов.";showMessage("");
}
function showProfile(user){
 currentUser=user;startFriendPresence();formView.hidden=true;profileView.hidden=false;disconnected.hidden=true;
 $("accountName").textContent=user.username;$("accountStatus").textContent="АККАУНТ ПОДКЛЮЧЁН";
 $("accountAvatar").textContent=(user.username||"P").slice(0,1).toUpperCase();$("accountAvatarLarge").textContent=(user.username||"P").slice(0,1).toUpperCase();
 $("accountProfileName").textContent=user.username;$("accountWins").textContent=Number(user.wins)||0;$("accountKills").textContent=Number(user.kills)||0;$("accountLosses").textContent=Number(user.losses)||0;
 const c=user.competitive||{elo:1000,level:4,matches:0,calibrationMatches:0,calibrated:false};$("competitiveProfileStats").innerHTML="<b>"+(c.calibrated?"СОРЕВНОВАТЕЛЬНЫЙ РАНГ · УРОВЕНЬ "+Number(c.level||1):"КАЛИБРОВКА · "+Number(c.calibrationMatches||0)+"/10")+"</b><div>"+Number(c.elo||1000)+" ELO</div><small>"+(c.calibrated?"Калибровка завершена":"Ранг появится после 10 матчей")+" · Матчей: "+Number(c.matches||0)+"</small>";loadCompetitiveHistory();
}

async function loadCompetitiveHistory(){const box=$("competitiveHistory");if(!box||!currentUser)return;try{const data=await request("/api/competitive/history",{method:"GET"}),items=data.history||[];box.innerHTML='<small>ИСТОРИЯ СОРЕВНОВАТЕЛЬНЫХ МАТЧЕЙ</small>'+(items.length?items.map(m=>'<div class="competitive-history-row"><div><b>'+escapeText(String(m.map||"MAP").toUpperCase())+' · '+(m.result==="win"?"ПОБЕДА":"ПОРАЖЕНИЕ")+'</b><small>'+formatDate(m.created_at)+' · '+m.score_for+':'+m.score_against+'</small></div><span class="'+(Number(m.elo_delta)>=0?"gain":"loss")+'">'+(Number(m.elo_delta)>0?"+":"")+Number(m.elo_delta)+' ELO</span></div>').join(""):'<div class="friend-empty">Соревновательных матчей пока нет.</div>');}catch(error){box.innerHTML='<small>ИСТОРИЯ СОРЕВНОВАТЕЛЬНЫХ МАТЧЕЙ</small><div class="friend-empty">'+escapeText(error.message)+'</div>';}}
function showGuest(){
 currentUser=null;stopFriendPresence();renderFriends([],[]);formView.hidden=false;profileView.hidden=true;
 $("accountName").textContent="ГОСТЬ";$("accountStatus").textContent="ВОЙТИ В АККАУНТ";$("accountAvatar").textContent="P";disconnected.hidden=apiReady();
}
function friendRow(user,actions="",showProfile=true){
 const online=!!user.online;
 return '<div class="friend-row"><span class="friend-dot '+(online?'online':'')+'"></span><div class="friend-meta"><b>'+escapeText(user.username)+'</b><small>'+(online?'В СЕТИ':'НЕ В СЕТИ')+'</small></div><div class="friend-actions">'+(showProfile?'<button class="friend-action" data-profile="'+escapeText(user.id)+'">ПРОФИЛЬ</button>':'')+actions+'</div></div>';
}
function renderFriends(friends=[],requests=[]){
 $("friendsCount").textContent=String(friends.length);
 $("friendsSidebarList").innerHTML=friends.length?friends.slice(0,6).map(u=>'<button class="cs-friend friend-sidebar-open" data-profile="'+escapeText(u.id)+'"><i>'+escapeText((u.username||"?").slice(0,1).toUpperCase())+'</i><span>'+escapeText(u.username)+'<small>'+(u.online?'В СЕТИ':'НЕ В СЕТИ')+'</small></span></button>').join(""):'<div class="cs-friend"><i>+</i><span>НЕТ ДРУЗЕЙ<small>НАЙДИ ИГРОКОВ</small></span></div>';
 $("friendsFullList").innerHTML=friends.length?friends.map(u=>friendRow(u,'<button class="friend-action" data-friend-remove="'+escapeText(u.id)+'">УДАЛИТЬ</button>')).join(""):'<div class="friend-empty">Пока нет друзей.</div>';
 $("friendRequestsList").innerHTML=requests.length?requests.map(u=>friendRow({...u,online:false},'<button class="friend-action" data-friend-accept="'+escapeText(u.id)+'">ПРИНЯТЬ</button><button class="friend-action" data-friend-decline="'+escapeText(u.id)+'">ОТКЛОНИТЬ</button>',false)).join(""):'<div class="friend-empty">Новых заявок нет.</div>';
}
async function loadFriends(){
 if(!currentUser||!apiReady())return;
 try{const data=await request("/api/friends",{method:"GET"});renderFriends(data.friends||[],data.requests||[]);}
 catch(error){friendMessage(error.message,true);}
}
function statusLabel(status){return ({pending:"ОЖИДАЕТ ОТВЕТА",accepted:"ДУЭЛЬ ПРИНЯТА",declined:"ОТКЛОНЕНО",cancelled:"ОТМЕНЕНО",completed:"ЗАВЕРШЕНО",expired:"ИСТЕКЛО"})[status]||status.toUpperCase();}
function renderDuels(items=[]){
 const incoming=items.filter(d=>d.incoming&&d.status==="pending");
 const outgoing=items.filter(d=>!d.incoming&&d.status==="pending");
 const active=items.filter(d=>d.status==="accepted");
 const history=items.filter(d=>["declined","cancelled","completed","expired"].includes(d.status));
 const row=d=>{
  const myKills=Number(d.incoming?d.challenged_kills:d.challenger_kills)||0;
  const detail=d.status==="completed"?(d.result==="WIN"?"ПОБЕДА":"ПОРАЖЕНИЕ")+" · "+myKills+" ФРАГОВ":statusLabel(d.status);
  return '<div class="duel-row"><div><b>'+escapeText(d.opponent)+'</b><small>'+formatDate(d.created_at)+' · '+detail+'</small></div><div class="duel-actions">'+(d.status==="pending"&&d.incoming?'<button class="friend-action" data-duel-accept="'+escapeText(d.id)+'">ПРИНЯТЬ</button><button class="friend-action" data-duel-decline="'+escapeText(d.id)+'">ОТКЛОНИТЬ</button>':d.status==="pending"?'<button class="friend-action" data-duel-cancel="'+escapeText(d.id)+'">ОТМЕНИТЬ</button>':d.status==="accepted"?'<span class="duel-active">КОМНАТА '+escapeText(d.room_code||"")+'</span>':'')+'</div></div>';
 };
 $("duelIncoming").innerHTML=incoming.length?incoming.map(row).join(""):'<div class="friend-empty">Входящих вызовов нет.</div>';
 $("duelOutgoing").innerHTML=outgoing.length?outgoing.map(row).join(""):'<div class="friend-empty">Исходящих вызовов нет.</div>';
 $("duelActive").innerHTML=active.length?active.map(row).join(""):'<div class="friend-empty">Активных дуэлей нет.</div>';
 $("duelHistory").innerHTML=history.length?history.map(row).join(""):'<div class="friend-empty">История пока пуста.</div>';
}
async function loadDuels(){
 if(!currentUser||!apiReady())return;
 try{
  const data=await request("/api/duels",{method:"GET"}),items=data.duels||[];renderDuels(items);
  if(!duelsInitialized){duelsInitialized=true;for(const duel of items){if(duel.status==="accepted"&&duel.room_code)joinedDuels.add(duel.id);}saveJoinedDuels();return;}
  for(const duel of items){
   if(duel.status!=="accepted"||!duel.room_code||joinedDuels.has(duel.id)||!window.fableOnlineConnectDuel)continue;
   joinedDuels.add(duel.id);saveJoinedDuels();
   try{const joined=await request("/api/rooms/join",{method:"POST",body:JSON.stringify({code:duel.room_code})});window.fableOnlineConnectDuel(joined,duel.incoming);}
   catch(error){joinedDuels.delete(duel.id);saveJoinedDuels();friendMessage("Дуэль принята, но подключиться к комнате не удалось: "+error.message,true);}
  }
 }catch(error){friendMessage(error.message,true);}
}
function startFriendPresence(){
 stopFriendPresence();if(!currentUser||!apiReady())return;
 const beat=()=>request("/api/presence",{method:"POST",body:"{}"}).then(()=>Promise.all([loadFriends(),loadDuels()])).catch(()=>{});
 beat();friendRefreshTimer=setInterval(beat,20000);duelRefreshTimer=setInterval(loadDuels,8000);
}
function stopFriendPresence(){if(friendRefreshTimer)clearInterval(friendRefreshTimer);if(duelRefreshTimer)clearInterval(duelRefreshTimer);friendRefreshTimer=duelRefreshTimer=null;}
function openFriends(){friendsModal.classList.add("visible");friendsModal.setAttribute("aria-hidden","false");$("friendSearchInput").focus();loadFriends();loadDuels();}
function closeFriends(){friendsModal.classList.remove("visible");friendsModal.setAttribute("aria-hidden","true");}
function closeProfile(){profileModal.classList.remove("visible");profileModal.setAttribute("aria-hidden","true");}
async function openPlayerProfile(id){
 if(!currentUser){friendMessage("Сначала войди в аккаунт.",true);return;}
 profileModal.classList.add("visible");profileModal.setAttribute("aria-hidden","false");
 $("playerProfileContent").innerHTML='<div class="friend-empty">ЗАГРУЖАЕМ ПРОФИЛЬ…</div>';
 try{
  const data=await request("/api/profile?userId="+encodeURIComponent(id),{method:"GET"}),p=data.profile;
  $("playerProfileContent").innerHTML='<div class="player-profile-head"><div class="player-profile-avatar">'+escapeText(p.username.slice(0,1).toUpperCase())+'</div><div><h3>'+escapeText(p.username)+'</h3><small><i class="friend-dot '+(p.online?'online':'')+'"></i> '+(p.online?'В СЕТИ':'НЕ В СЕТИ')+'</small></div></div><div class="player-profile-date">В ИГРЕ С '+formatDate(p.createdAt)+'</div><div class="player-profile-stats"><div><b>'+p.wins+'</b><small>ПОБЕДЫ</small></div><div><b>'+p.losses+'</b><small>ПОРАЖЕНИЯ</small></div><div><b>'+p.matches+'</b><small>МАТЧИ</small></div><div><b>'+p.kills+'</b><small>УБИЙСТВА</small></div><div><b>'+p.deaths+'</b><small>СМЕРТИ</small></div><div><b>'+p.winRate+'%</b><small>WIN RATE</small></div><div><b>'+Number(p.ratio||0).toFixed(2)+'</b><small>W / L RATIO</small></div></div><button class="account-submit" id="playerChallenge" type="button" data-challenge="'+escapeText(p.id)+'">ВЫЗВАТЬ НА ДУЭЛЬ</button>';
 }catch(error){$("playerProfileContent").textContent=error.message;}
}
$("friendsOpen").addEventListener("click",openFriends);$("friendsClose").addEventListener("click",closeFriends);
friendsModal.addEventListener("click",e=>{if(e.target===friendsModal)closeFriends();});
$("playerProfileClose").addEventListener("click",closeProfile);profileModal.addEventListener("click",e=>{if(e.target===profileModal)closeProfile();});
$("friendSearchButton").addEventListener("click",async()=>{
 if(!currentUser){friendMessage("Сначала войди в аккаунт.",true);return;}
 const username=$("friendSearchInput").value.trim();
 if(!/^[A-Za-z0-9_]{3,16}$/.test(username)){friendMessage("Введи ник: 3–16 латинских букв, цифр или _.",true);return;}
 $("friendSearchResults").innerHTML='<div class="friend-empty">Поиск…</div>';
 try{const data=await request("/api/friends/search",{method:"POST",body:JSON.stringify({username})});
 $("friendSearchResults").innerHTML=data.user?friendRow(data.user,'<button class="friend-action" data-friend-add="'+escapeText(data.user.id)+'">ДОБАВИТЬ</button>',false):'<div class="friend-empty">Игрок не найден или уже есть связь.</div>';friendMessage("");
 }catch(error){friendMessage(error.message,true);}
});
document.addEventListener("click",async e=>{
 const target=e.target.closest("[data-profile],[data-friend-add],[data-friend-accept],[data-friend-decline],[data-friend-remove],[data-duel-accept],[data-duel-decline],[data-duel-cancel],[data-challenge]");
 if(!target)return;
 if(target.dataset.profile){openPlayerProfile(target.dataset.profile);return;}
 if(target.dataset.challenge){
  target.disabled=true;
  try{await request("/api/duels/create",{method:"POST",body:JSON.stringify({userId:target.dataset.challenge})});closeProfile();friendMessage("Вызов на дуэль отправлен.");await loadDuels();}
  catch(error){friendMessage(error.message,true);target.disabled=false;}return;
 }
 const add=target.dataset.friendAdd,accept=target.dataset.friendAccept,decline=target.dataset.friendDecline,remove=target.dataset.friendRemove;
 const duelAccept=target.dataset.duelAccept,duelDecline=target.dataset.duelDecline,duelCancel=target.dataset.duelCancel;
 if(add||accept||decline||remove){
  const id=add||accept||decline||remove,action=add?"add":accept?"accept":decline?"decline":"remove";target.disabled=true;
  try{await request("/api/friends/"+action,{method:"POST",body:JSON.stringify({userId:id})});friendMessage(action==="add"?"Заявка отправлена.":action==="accept"?"Друг добавлен.":action==="decline"?"Заявка отклонена.":"Друг удалён.");await loadFriends();}
  catch(error){friendMessage(error.message,true);target.disabled=false;}return;
 }
 if(duelAccept||duelDecline||duelCancel){
  target.disabled=true;const action=duelAccept?"accept":duelDecline?"decline":"cancel",duelId=duelAccept||duelDecline||duelCancel;
  try{const result=await request("/api/duels/"+action,{method:"POST",body:JSON.stringify({duelId})});
   if(action==="accept"&&result.wsPath&&window.fableOnlineConnectDuel){joinedDuels.add(duelId);saveJoinedDuels();window.fableOnlineConnectDuel(result,true);}
   friendMessage(action==="accept"?"Дуэль принята. Подключаемся…":action==="decline"?"Вызов отклонён.":"Вызов отменён.");await loadDuels();
  }catch(error){friendMessage(error.message,true);target.disabled=false;}return;
 }
});

const leaderboardModal=$("leaderboardModal");
async function openLeaderboard(){leaderboardModal.classList.add("visible");leaderboardModal.setAttribute("aria-hidden","false");$("leaderboardRows").innerHTML='<div class="friend-empty">Загружаем рейтинг…</div>';try{const data=await request("/api/competitive/leaderboard",{method:"GET"});const players=data.players||[];$("leaderboardRows").innerHTML=players.length?players.map(p=>'<div class="leaderboard-row"><span class="place">#'+p.place+'</span><div><b>'+escapeText(p.username)+'</b><small>УРОВЕНЬ '+p.level+' · '+p.wins+' ПОБЕД / '+p.losses+' ПОРАЖЕНИЙ</small></div><strong>'+p.elo+' ELO</strong></div>').join(""):'<div class="friend-empty">Пока нет сыгранных соревновательных матчей.</div>';}catch(error){$("leaderboardRows").textContent=error.message;}}
$("leaderboardOpen")?.addEventListener("click",openLeaderboard);$("leaderboardClose")?.addEventListener("click",()=>{leaderboardModal.classList.remove("visible");leaderboardModal.setAttribute("aria-hidden","true");});leaderboardModal?.addEventListener("click",e=>{if(e.target===leaderboardModal){leaderboardModal.classList.remove("visible");leaderboardModal.setAttribute("aria-hidden","true");}});
window.addEventListener("fable-competitive-updated",()=>{if(currentUser)request("/api/me",{method:"GET"}).then(d=>{if(d.user)showProfile(d.user);}).catch(()=>{});});
function openModal(){modal.classList.add("visible");modal.setAttribute("aria-hidden","false");if(!apiReady())showMessage("Сервер аккаунтов ещё не настроен.",true);else if(!currentUser)$("accountUsername").focus();}
function closeModal(){modal.classList.remove("visible");modal.setAttribute("aria-hidden","true");}
$("accountOpen").addEventListener("click",openModal);$("accountClose").addEventListener("click",closeModal);
modal.addEventListener("click",e=>{if(e.target===modal)closeModal();});
document.addEventListener("keydown",e=>{if(e.key==="Escape"){if(modal.classList.contains("visible"))closeModal();if(profileModal.classList.contains("visible"))closeProfile();}});
$("accountLoginTab").addEventListener("click",()=>setMode("login"));$("accountRegisterTab").addEventListener("click",()=>setMode("register"));
form.addEventListener("submit",async e=>{
 e.preventDefault();if(!apiReady()){showMessage("Сначала разверни Worker и укажи его адрес в src/account-config.js.",true);return;}
 const username=$("accountUsername").value.trim(),password=$("accountPassword").value;
 if(!/^[A-Za-z0-9_]{3,16}$/.test(username)){showMessage("Никнейм должен содержать 3–16 латинских букв, цифр или _.",true);return;}
 if(password.length<8||password.length>128){showMessage("Пароль должен содержать от 8 до 128 символов.",true);return;}
 const submit=$("accountSubmit");submit.disabled=true;showMessage(mode==="login"?"Выполняется вход…":"Создаём аккаунт…");
 try{const data=await request(mode==="login"?"/api/login":"/api/register",{method:"POST",body:JSON.stringify({username,password})});
  if(!data.token||!data.user)throw new Error("Сервер не вернул данные аккаунта");
  localStorage.setItem(tokenKey,data.token);showProfile(data.user);showMessage("Аккаунт подключён.");$("accountPassword").value="";
 }catch(error){showMessage(error.message||"Не удалось подключиться.",true);}finally{submit.disabled=false;}
});
$("accountLogout").addEventListener("click",async()=>{
 try{if(apiReady())await request("/api/logout",{method:"POST",body:"{}"});}catch{}
 localStorage.removeItem(tokenKey);showGuest();setMode("login");showMessage("Ты вышел из аккаунта.");
});
async function restoreSession(){
 showGuest();setMode("login");if(!apiReady())return;const token=localStorage.getItem(tokenKey);if(!token)return;
 try{const data=await request("/api/me",{method:"GET"});if(data.user){showProfile(data.user);await Promise.all([loadFriends(),loadDuels()]);}else localStorage.removeItem(tokenKey);}
 catch{localStorage.removeItem(tokenKey);}
}
restoreSession();
