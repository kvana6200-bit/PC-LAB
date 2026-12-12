import { ACCOUNT_API } from "./account-config.js";
const $=id=>document.getElementById(id);
const modal=$("onlineModal"),message=$("onlineMessage"),roomBox=$("onlineRoom");
let mode="1v1",competitive=false,socket=null,room=null,isHost=false;
function token(){return localStorage.getItem("fableStrikeSession")||"";}
function say(text,error=false){message.textContent=text;message.classList.toggle("error",error);}
function open(){modal.classList.add("open");modal.setAttribute("aria-hidden","false");say(token()?"":"Сначала войди в аккаунт.",!token());}
function close(){modal.classList.remove("open");modal.setAttribute("aria-hidden","true");}
function leaveRoom(){
 if(socket&&socket.readyState===WebSocket.OPEN){try{socket.send(JSON.stringify({type:"leave"}));}catch{}}
 if(socket){socket.close();socket=null;}
 window.fableOnlineSend=null;window.fableOnlinePlayerId=null;window.fableOnlineIsHost=false;room=null;isHost=false;$("onlineStart").hidden=true;roomBox.hidden=true;$("onlinePlayers").innerHTML="";
 $("onlineConnection").textContent="НЕ ПОДКЛЮЧЁН";say("Ты вышел из комнаты.");
}
$("onlineOpen")?.addEventListener("click",open);$("onlineClose").addEventListener("click",close);$("onlineLeave").addEventListener("click",leaveRoom);
modal.addEventListener("click",e=>{if(e.target===modal)close();});
document.querySelectorAll("[data-online-mode]").forEach(b=>b.addEventListener("click",()=>{mode=b.dataset.onlineMode;competitive=false;document.querySelectorAll("[data-online-mode],[data-online-competitive]").forEach(x=>x.classList.toggle("active",x===b));}));
$("onlineCompetitive")?.addEventListener("click",()=>{mode="4v4";competitive=true;document.querySelectorAll("[data-online-mode],[data-online-competitive]").forEach(x=>x.classList.toggle("active",x.id==="onlineCompetitive"));});
$("competitiveOpen")?.addEventListener("click",()=>{$("onlineOpen")?.click();$("onlineCompetitive")?.click();});
$("duelsOpen")?.addEventListener("click",()=>{$("friendsOpen")?.click();});
async function request(path,data){
 const response=await fetch(ACCOUNT_API+path,{method:"POST",headers:{"Content-Type":"application/json","Authorization":"Bearer "+token()},body:JSON.stringify(data)});
 const result=await response.json();if(!response.ok)throw new Error(result.error||"Ошибка сервера");return result;
}
async function connect(result,host=false){
 isHost=host;room=result.room;competitive=!!room.competitive;$("onlineStart").hidden=!isHost;$("onlineStart").disabled=!!room.competitive&&room.players.length!==8;window.fableOnlinePlayerId=result.playerId;window.fableOnlineIsHost=isHost;roomBox.hidden=false;$("onlineRoomCode").textContent=room.code;$("onlineRoomInfo").textContent=room.mode+" · "+(room.competitive?"СОРЕВНОВАТЕЛЬНЫЙ · ":"")+room.map.toUpperCase()+" · "+room.players.length+"/"+room.maxPlayers;
 renderPlayers(room.players);$("onlineConnection").textContent="ПОДКЛЮЧЕНИЕ К СЕРВЕРУ…";
 const wsUrl=ACCOUNT_API.replace(/^http/,"ws")+result.wsPath;
 socket=new WebSocket(wsUrl+"?ticket="+encodeURIComponent(result.wsTicket)+"&player="+encodeURIComponent(result.playerId));
 window.fableOnlineSend=(payload)=>{
  if(!socket||socket.readyState!==WebSocket.OPEN)return false;
  try{socket.send(JSON.stringify(payload));return true;}catch{return false;}
 };
 socket.addEventListener("open",()=>{$("onlineConnection").textContent="СОЕДИНЕНИЕ УСТАНОВЛЕНО";say("Ты подключён к комнате "+room.code);});
 socket.addEventListener("message",event=>{let data;try{data=JSON.parse(event.data)}catch{return}if(data.room){room=data.room;renderPlayers(room.players);$("onlineRoomInfo").textContent=room.mode+" · "+(room.competitive?"СОРЕВНОВАТЕЛЬНЫЙ · ":"")+room.map.toUpperCase()+" · "+room.players.length+"/"+room.maxPlayers;}if(data.type==="match_error"){say(data.error||"Не удалось начать матч.",true);}if(data.type==="competitive_completed"){say("Матч завершён! Рейтинг обновлён.");window.dispatchEvent(new CustomEvent("fable-competitive-updated"));}if(data.type==="match_start"){localStorage.setItem("rebornMap",data.map);localStorage.setItem("rebornMode",data.mode);const self=data.players?.find(p=>p.id===window.fableOnlinePlayerId);if(self)localStorage.setItem("rebornTeam",self.team==="T"?"red":"blue");close();if(typeof window.rebornBeginMapLoading==="function")window.rebornBeginMapLoading();}window.dispatchEvent(new CustomEvent("fable-online-message",{detail:data}));});
 socket.addEventListener("close",()=>{$("onlineConnection").textContent="СОЕДИНЕНИЕ ЗАКРЫТО";window.fableOnlineSend=null;});
 socket.addEventListener("error",()=>{$("onlineConnection").textContent="ОШИБКА СОЕДИНЕНИЯ";});
}
window.fableOnlineConnectDuel=(result,host=false)=>{open();connect(result,host);};
function renderPlayers(players){$("onlinePlayers").innerHTML=players.map(p=>'<div class="online-player">'+escapeHtml(p.username)+' <span>· '+p.team+'</span></div>').join("");if(room?.competitive){const ct=players.filter(p=>p.team==="CT").length,t=players.filter(p=>p.team==="T").length;$("onlineRoomInfo").textContent="СОРЕВНОВАТЕЛЬНЫЙ 4v4 · "+room.map.toUpperCase()+" · "+players.length+"/8 · КТ "+ct+"/4 · Т "+t+"/4;$("onlineStart").disabled=players.length!==8||ct!==4||t!==4;}}
function escapeHtml(s){return String(s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));}
$("onlineCreate").addEventListener("click",async()=>{try{if(!token())throw new Error("Сначала войди в аккаунт.");say("Создаём комнату…");const result=await request("/api/rooms/create",{mode,competitive:competitive&&mode==="4v4",map:$("onlineMap").value});await connect(result,true);}catch(e){say(e.message,true);}});
$("onlineJoin").addEventListener("click",async()=>{try{if(!token())throw new Error("Сначала войди в аккаунт.");say("Подключаемся…");const result=await request("/api/rooms/join",{code:$("onlineCode").value});await connect(result,false);}catch(e){say(e.message,true);}});
$("onlineStart").addEventListener("click",()=>{if(room?.competitive&&room.players.length!==8){say("Для рейтингового матча нужны все 8 игроков.",true);return;}if(!isHost||!room||!socket||socket.readyState!==WebSocket.OPEN){say("Начать матч может только создатель комнаты.",true);return;}window.fableOnlineSend?.({type:"action",action:"start",map:room.map});localStorage.setItem("rebornMap",room.map);localStorage.setItem("rebornMode",room.mode);const self=room.players?.find(p=>p.id===window.fableOnlinePlayerId);if(self)localStorage.setItem("rebornTeam",self.team==="T"?"red":"blue");close();if(typeof window.rebornBeginMapLoading==="function")window.rebornBeginMapLoading();else say("Не удалось запустить матч. Обнови страницу.",true);});
window.addEventListener("beforeunload",()=>{if(socket)socket.close();});
