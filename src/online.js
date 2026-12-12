import { ACCOUNT_API } from "./account-config.js";
const $=id=>document.getElementById(id);
const modal=$("onlineModal"),message=$("onlineMessage"),roomBox=$("onlineRoom");
let mode="1v1",competitive=false,socket=null,room=null,isHost=false,queueTimer=null,readyClock=null,queueMode=null,readyUntil=0,readySent=false;
function token(){return localStorage.getItem("fableStrikeSession")||"";}
function say(text,error=false){message.textContent=text;message.classList.toggle("error",error);}
function open(){modal.classList.add("open");modal.setAttribute("aria-hidden","false");say(token()?"":"Сначала войди в аккаунт.",!token());}
function syncCompetitiveUI(){const groupJoin=document.querySelector(".online-join");if(groupJoin)groupJoin.hidden=competitive;const mapLabel=document.querySelector('label[for="onlineMap"]');const mapSelect=$("onlineMap");if(mapLabel)mapLabel.hidden=competitive;if(mapSelect)mapSelect.hidden=competitive;const roomCodeLabel=$("onlineRoomCode")?.parentElement;if(roomCodeLabel)roomCodeLabel.hidden=!!room?.competitive;}
function close(){modal.classList.remove("open");modal.setAttribute("aria-hidden","true");}
function leaveRoom(){
 if(socket&&socket.readyState===WebSocket.OPEN){try{socket.send(JSON.stringify({type:"leave"}));}catch{}}
 if(socket){socket.close();socket=null;}
 window.fableOnlineSend=null;window.fableOnlinePlayerId=null;window.fableOnlineIsHost=false;room=null;isHost=false;$("onlineStart").hidden=true;roomBox.hidden=true;$("onlinePlayers").innerHTML="";
 $("onlineConnection").textContent="НЕ ПОДКЛЮЧЁН";say("Ты вышел из комнаты.");
}
$("onlineOpen")?.addEventListener("click",open);$("onlineClose").addEventListener("click",close);$("onlineLeave").addEventListener("click",leaveRoom);
modal.addEventListener("click",e=>{if(e.target===modal)close();});
document.querySelectorAll("[data-online-mode]").forEach(b=>b.addEventListener("click",()=>{mode=b.dataset.onlineMode;competitive=false;document.querySelectorAll("[data-online-mode],[data-online-competitive]").forEach(x=>x.classList.toggle("active",x===b));syncCompetitiveUI();}));
$("onlineCompetitive")?.addEventListener("click",()=>{mode="4v4";competitive=true;document.querySelectorAll("[data-online-mode],[data-online-competitive]").forEach(x=>x.classList.toggle("active",x.id==="onlineCompetitive"));syncCompetitiveUI();});
$("competitiveOpen")?.addEventListener("click",()=>{$("onlineOpen")?.click();$("onlineCompetitive")?.click();});
$("duelsOpen")?.addEventListener("click",()=>{$("friendsOpen")?.click();});
async function request(path,data){
 const response=await fetch(ACCOUNT_API+path,{method:"POST",headers:{"Content-Type":"application/json","Authorization":"Bearer "+token()},body:JSON.stringify(data)});
 const result=await response.json();if(!response.ok)throw new Error(result.error||"Ошибка сервера");return result;
}
function stopQueueTimers(){if(queueTimer){clearInterval(queueTimer);queueTimer=null;}if(readyClock){clearInterval(readyClock);readyClock=null;}}
function showReady(expiresAt){readyUntil=expiresAt||Date.now()+15000;$("matchReady").hidden=false;$("matchSearch").hidden=true;updateReadyClock();if(readyClock)clearInterval(readyClock);readyClock=setInterval(updateReadyClock,200);}
function updateReadyClock(){const left=Math.max(0,Math.ceil((readyUntil-Date.now())/1000));$("matchReadyTimer").textContent=String(left).padStart(2,"0");if(left<=0&&readyClock){clearInterval(readyClock);readyClock=null;}}
async function queueRequest(path,data={}){return request("/api/matchmaking/"+path,data);}
async function startMatchSearch(){
 if(!token())throw new Error("Сначала войди в аккаунт.");
 if(queueTimer)stopQueueTimers();
 if(socket)leaveRoom();
 queueMode=competitive?"4v4":(mode==="1v1"?"1v1":null);
 if(!queueMode)throw new Error("Автопоиск доступен для дуэлей 1 на 1 и соревновательного 4 на 4.");
 readySent=false;$("matchSearch").hidden=false;$("matchReady").hidden=true;$("matchSearchButton").disabled=true;$("matchCancel").hidden=false;$("matchCancel").disabled=false;$("matchSearchText").textContent="ИЩЕМ ИГРОКОВ…";$("matchSearchCount").textContent="Ожидание соперников";
 try{
  await queueRequest("queue",{mode:queueMode});
  $("matchSearchButton").disabled=false;
  queueTimer=setInterval(pollMatchSearch,1200);await pollMatchSearch();
 }catch(error){
  $("matchSearchButton").disabled=false;$("matchSearch").hidden=false;$("matchReady").hidden=true;$("matchCancel").hidden=true;
  $("matchSearchText").textContent="НЕ УДАЛОСЬ НАЧАТЬ ПОИСК";$("matchSearchCount").textContent="Нажми «НАЙТИ МАТЧ», чтобы попробовать снова.";
  throw error;
 }
}
async function pollMatchSearch(){
 try{
  const data=await queueRequest("status");
  if(data.status==="found"){stopQueueTimers();$("matchSearch").hidden=true;$("matchReady").hidden=true;say("Матч найден. Подключаемся…");await connect(data,false);return;}
  if(data.status==="ready"){if($("matchReady").hidden)showReady(data.expiresAt);$("matchSearchText").textContent="МАТЧ НАЙДЕН";$("matchSearchCount").textContent="Подтверди готовность";$("matchReadyTimer").textContent=String(Math.max(0,Math.ceil((data.expiresAt-Date.now())/1000))).padStart(2,"0");}
  else if(data.status==="searching"){$("matchSearch").hidden=false;$("matchReady").hidden=true;$("matchSearchText").textContent="ИЩЕМ ИГРОКОВ…";$("matchSearchCount").textContent="Игроков в очереди: "+(data.players||1);}
  else{stopQueueTimers();$("matchReady").hidden=true;$("matchSearch").hidden=false;$("matchSearchText").textContent="ПОИСК ОСТАНОВЛЕН";$("matchSearchCount").textContent="Нажми «НАЙТИ МАТЧ», чтобы начать заново.";}
 }catch(e){say(e.message,true);stopQueueTimers();}
}
async function confirmMatch(accepted){
 try{
  $("matchAccept").disabled=true;$("matchDecline").disabled=true;
  const data=await queueRequest("ready",{accepted});
  if(!accepted){$("matchReady").hidden=true;say("Подбор продолжается для подтвердивших игроков.");return;}
  $("matchReadyTitle").textContent="ОЖИДАЕМ ОСТАЛЬНЫХ ИГРОКОВ";
  if(data.status==="found"){stopQueueTimers();$("matchReady").hidden=true;await connect(data,false);}
 }catch(e){say(e.message,true);$("matchReady").hidden=true;stopQueueTimers();}
 finally{$("matchAccept").disabled=false;$("matchDecline").disabled=false;}
}
async function cancelMatchSearch(){
 stopQueueTimers();try{await queueRequest("cancel");}catch{}
 $("matchReady").hidden=true;$("matchSearch").hidden=false;$("matchSearchButton").disabled=false;$("matchCancel").hidden=true;$("matchCancel").disabled=false;
 $("matchSearchText").textContent="ПОИСК ОТМЕНЁН";$("matchSearchCount").textContent="Нажми «НАЙТИ МАТЧ», чтобы начать новый поиск.";
 say("Поиск отменён. Можно сразу начать заново.");
}
async function connect(result,host=false){
 isHost=host;room=result.room;competitive=!!room.competitive;syncCompetitiveUI();$("onlineStart").hidden=!isHost;$("onlineStart").disabled=!!room.competitive&&room.players.length!==8;window.fableOnlinePlayerId=result.playerId;window.fableOnlineIsHost=isHost;roomBox.hidden=false;$("onlineRoomCode").textContent=room.code;$("onlineRoomInfo").textContent=room.mode+" · "+(room.competitive?"СОРЕВНОВАТЕЛЬНЫЙ · ":"")+room.map.toUpperCase()+" · "+room.players.length+"/"+room.maxPlayers;
 renderPlayers(room.players);$("onlineConnection").textContent="ПОДКЛЮЧЕНИЕ К СЕРВЕРУ…";
 const wsUrl=ACCOUNT_API.replace(/^http/,"ws")+result.wsPath;
 socket=new WebSocket(wsUrl+"?ticket="+encodeURIComponent(result.wsTicket)+"&player="+encodeURIComponent(result.playerId));
 window.fableOnlineSend=(payload)=>{
  if(!socket||socket.readyState!==WebSocket.OPEN)return false;
  try{socket.send(JSON.stringify(payload));return true;}catch{return false;}
 };
 socket.addEventListener("open",()=>{$("onlineConnection").textContent="СОЕДИНЕНИЕ УСТАНОВЛЕНО";say("Ты подключён к комнате "+room.code);});
 socket.addEventListener("message",event=>{let data;try{data=JSON.parse(event.data)}catch{return}if(data.room){room=data.room;renderPlayers(room.players);$("onlineRoomInfo").textContent=room.mode+" · "+(room.competitive?"СОРЕВНОВАТЕЛЬНЫЙ · ":"")+room.map.toUpperCase()+" · "+room.players.length+"/"+room.maxPlayers;}if(data.type==="match_error"){say(data.error||"Не удалось начать матч.",true);if(isHost)$("onlineStart").disabled=false;}if(data.type==="competitive_completed"){say("Матч завершён! Рейтинг обновлён.");window.dispatchEvent(new CustomEvent("fable-competitive-updated"));}if(data.type==="match_start"){window.fableOnlineTeams=Object.fromEntries((data.players||[]).map(p=>[p.id,p.team]));localStorage.setItem("rebornMap",data.map);localStorage.setItem("rebornMode",data.mode);const self=data.players?.find(p=>p.id===window.fableOnlinePlayerId);if(self)localStorage.setItem("rebornTeam",self.team==="T"?"red":"blue");close();if(typeof window.rebornBeginMapLoading==="function")window.rebornBeginMapLoading();}window.dispatchEvent(new CustomEvent("fable-online-message",{detail:data}));});
 socket.addEventListener("close",()=>{$("onlineConnection").textContent="СОЕДИНЕНИЕ ЗАКРЫТО";window.fableOnlineSend=null;});
 socket.addEventListener("error",()=>{$("onlineConnection").textContent="ОШИБКА СОЕДИНЕНИЯ";});
}
window.fableOnlineConnectDuel=(result,host=false)=>{open();connect(result,host);};
function renderPlayers(players){$("onlinePlayers").innerHTML=players.map(p=>'<div class="online-player">'+escapeHtml(p.username)+' <span>· '+p.team+'</span></div>').join("");if(room?.competitive){const ct=players.filter(p=>p.team==="CT").length,t=players.filter(p=>p.team==="T").length;$("onlineRoomInfo").textContent="СОРЕВНОВАТЕЛЬНЫЙ 4v4 · "+room.map.toUpperCase()+" · "+players.length+"/8 · КТ "+ct+"/4 · Т "+t+"/4";$("onlineStart").disabled=players.length!==8||ct!==4||t!==4;}}
function escapeHtml(s){return String(s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));}
$("matchSearchButton").addEventListener("click",async()=>{try{await startMatchSearch();}catch(e){say(e.message,true);}});
$("matchCancel").addEventListener("click",cancelMatchSearch);
$("matchAccept").addEventListener("click",()=>confirmMatch(true));$("matchDecline").addEventListener("click",()=>confirmMatch(false));
$("onlineCreate").addEventListener("click",async()=>{try{if(!token())throw new Error("Сначала войди в аккаунт.");say("Создаём комнату…");const result=await request("/api/rooms/create",{mode,competitive:competitive&&mode==="4v4",map:$("onlineMap").value});await connect(result,true);}catch(e){say(e.message,true);}});
$("onlineJoin").addEventListener("click",async()=>{try{if(!token())throw new Error("Сначала войди в аккаунт.");say("Подключаемся…");const result=await request("/api/rooms/join",{code:$("onlineCode").value});await connect(result,false);}catch(e){say(e.message,true);}});
$("onlineStart").addEventListener("click",()=>{if(room?.competitive&&room.players.length!==8){say("Для рейтингового матча нужны все 8 игроков.",true);return;}if(!isHost||!room||!socket||socket.readyState!==WebSocket.OPEN){say("Начать матч может только создатель комнаты.",true);return;}const sent=window.fableOnlineSend?.({type:"action",action:"start",map:room.map});if(!sent){say("Нет соединения с сервером.",true);return;}$("onlineStart").disabled=true;say("Ожидаем подтверждение сервера…");});
window.addEventListener("beforeunload",()=>{stopQueueTimers();if(socket)socket.close();});
