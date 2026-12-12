const json = (data, status=200, headers={}) => new Response(JSON.stringify(data), {status, headers:{"Content-Type":"application/json; charset=utf-8","Cache-Control":"no-store",...headers}});
const encoder = new TextEncoder();
const SESSION_SECONDS = 7 * 24 * 60 * 60;
const ITERATIONS = 100000;
const BUILD_VERSION = "2026-12-12-matchmaking-v3";
const CALIBRATION_MATCHES=10;
const ELO_K=32;
function rankLevel(elo){const n=Number(elo)||0;return n>=2200?10:n>=1900?9:n>=1700?8:n>=1500?7:n>=1300?6:n>=1100?5:n>=900?4:n>=700?3:n>=500?2:1;}
function rankProgress(elo){const n=Math.max(0,Number(elo)||0),level=rankLevel(n),bounds=[0,500,700,900,1100,1300,1500,1700,1900,2200,Infinity],low=bounds[level-1],high=bounds[level];return {progress:high===Infinity?100:Math.max(0,Math.min(100,Math.round((n-low)/(high-low)*100))),nextElo:high===Infinity?null:high};}

function corsHeaders(request, env){
  const origin=request.headers.get("Origin")||"";
  const allowed=env.ALLOWED_ORIGIN||"https://kvana6200-bit.github.io";
  if(origin!==allowed) return {};
  return {"Access-Control-Allow-Origin":origin,"Access-Control-Allow-Methods":"GET,POST,OPTIONS","Access-Control-Allow-Headers":"Content-Type,Authorization","Vary":"Origin"};
}
function toHex(bytes){return Array.from(new Uint8Array(bytes),b=>b.toString(16).padStart(2,"0")).join("");}
function fromHex(hex){const out=new Uint8Array(hex.length/2);for(let i=0;i<out.length;i++)out[i]=parseInt(hex.slice(i*2,i*2+2),16);return out;}
function randomToken(){const b=crypto.getRandomValues(new Uint8Array(32));return btoa(String.fromCharCode(...b)).replace(/\+/g,"-").replace(/\//g,"_").replace(/=+$/,"");}
async function sha256(value){return toHex(await crypto.subtle.digest("SHA-256",encoder.encode(value)));}
async function passwordHash(password,saltHex){
  const key=await crypto.subtle.importKey("raw",encoder.encode(password),"PBKDF2",false,["deriveBits"]);
  const bits=await crypto.subtle.deriveBits({name:"PBKDF2",salt:fromHex(saltHex),iterations:ITERATIONS,hash:"SHA-256"},key,256);
  return toHex(bits);
}
function safeUser(row){const elo=Number(row.competitive_elo)||1000,calibration=Number(row.calibration_matches)||0;return {id:row.id,username:row.username,createdAt:row.created_at,wins:row.wins||0,losses:row.losses||0,kills:row.kills||0,deaths:row.deaths||0,competitive:{elo,level:rankLevel(elo),...rankProgress(elo),matches:Number(row.competitive_matches)||0,wins:Number(row.competitive_wins)||0,losses:Number(row.competitive_losses)||0,calibrationMatches:calibration,calibrated:calibration>=CALIBRATION_MATCHES}};}
async function readJson(request){
  const length=Number(request.headers.get("Content-Length")||0);
  if(length>4096) throw new Error("Слишком большой запрос");
  const body=await request.json();
  if(!body||typeof body!=="object"||Array.isArray(body)) throw new Error("Некорректные данные");
  return body;
}
async function issueSession(env,user){
  const token=randomToken(),tokenHash=await sha256(token),now=Math.floor(Date.now()/1000),expires=now+SESSION_SECONDS;
  await env.DB.prepare("INSERT INTO sessions (token_hash,user_id,created_at,expires_at) VALUES (?1,?2,?3,?4)").bind(tokenHash,user.id,now,expires).run();
  return token;
}
async function authenticatedUser(request,env){
  const auth=request.headers.get("Authorization")||"";
  if(!auth.startsWith("Bearer ")) return null;
  const token=auth.slice(7);if(token.length<30||token.length>100)return null;
  const hash=await sha256(token),now=Math.floor(Date.now()/1000);
  const row=await env.DB.prepare("SELECT users.id,users.username,users.created_at,users.wins,users.losses,users.kills,users.deaths,users.competitive_elo,users.competitive_matches,users.competitive_wins,users.competitive_losses,users.calibration_matches FROM sessions JOIN users ON users.id=sessions.user_id WHERE sessions.token_hash=?1 AND sessions.expires_at>?2").bind(hash,now).first();
  return row?{user:row,tokenHash:hash}:null;
}

export class MatchRoom {
  constructor(state, env){ this.state=state; this.env=env; this.sockets=new Map(); }
  async fetch(request){
    const url=new URL(request.url);
    if(url.pathname.startsWith("/mm/")) return this.matchmakingFetch(request,url);
    if(url.pathname==="/create"&&request.method==="POST"){
      const body=await request.json();
      const existing=await this.state.storage.get("room");
      if(existing)return json({error:"Комната уже существует."},409);
      const room={code:body.code,hostId:body.player.id,duelId:body.duelId||null,competitive:!!body.competitive&&body.mode==="4v4",autoStart:body.autoStart===true,createdAt:Date.now(),mode:body.mode==="4v4"?"4v4":"1v1",map:["factory","urban","sandstone"].includes(body.map)?body.map:"factory",players:[],match:{started:false,round:0,score:{CT:0,T:0},alive:{},kills:{},deaths:{}}};
      room.players.push({id:body.player.id,username:body.player.username,team:body.player.team==="T"?"T":"CT"});
      await this.state.storage.put("room",room);
      return json({room:safeRoom(room)},201);
    }
    if(url.pathname==="/join"&&request.method==="POST"){
      const body=await request.json(),room=await this.state.storage.get("room");
      if(!room)return json({error:"Комната не найдена."},404);
      if(room.players.some(p=>p.id===body.player.id))return json({room:safeRoom(room)},200);
      if(room.match?.started)return json({error:"Матч уже начался."},409);
      const max=room.mode==="4v4"?8:2;
      if(room.players.length>=max)return json({error:"Комната заполнена."},409);
      const teamCounts={CT:room.players.filter(p=>p.team==="CT").length,T:room.players.filter(p=>p.team==="T").length};
      const team=teamCounts.CT<=teamCounts.T?"CT":"T";
      room.players.push({id:body.player.id,username:body.player.username,team});
      await this.state.storage.put("room",room);
      this.broadcast({type:"players",room:safeRoom(room)});
      return json({room:safeRoom(room)},200);
    }
    if(url.pathname==="/ticket"&&request.method==="POST"){
      const body=await request.json();
      const tickets=await this.state.storage.get("tickets")||{};
      tickets[body.playerId]={value:body.ticket,expires:Date.now()+60000};
      await this.state.storage.put("tickets",tickets);
      return json({ok:true});
    }
    if(url.pathname==="/ws"){
      if(request.headers.get("Upgrade")!=="websocket")return new Response("WebSocket required",{status:426});
      const room=await this.state.storage.get("room");
      if(!room)return json({error:"Комната не найдена."},404);
      const id=request.headers.get("X-Player-Id"),ticket=request.headers.get("X-Room-Ticket");
      const player=room.players.find(p=>p.id===id);
      const tickets=await this.state.storage.get("tickets")||{},saved=tickets[id];
      if(!player||!saved||saved.value!==ticket||saved.expires<Date.now())return json({error:"Недействительный билет подключения. Нажми войти ещё раз."},403);
      delete tickets[id];await this.state.storage.put("tickets",tickets);
      const pair=new WebSocketPair(),client=pair[0],server=pair[1];server.accept();
      this.sockets.set(id,server);
      server.addEventListener("message",event=>this.onMessage(id,event.data));
      server.addEventListener("close",()=>this.onClose(id));
      server.addEventListener("error",()=>this.onClose(id));
      server.send(JSON.stringify({type:"welcome",room:safeRoom(room),self:player}));
      this.broadcast({type:"presence",playerId:id,online:true});
      if(room.autoStart&&!room.match?.started&&room.players.length===(room.mode==="4v4"?8:2)&&room.players.every(p=>this.sockets.has(p.id))){room.match={started:true,round:1,score:{CT:0,T:0},alive:Object.fromEntries(room.players.map(p=>[p.id,true])),kills:{},deaths:{},finalized:false};await this.state.storage.put("room",room);this.broadcast({type:"match_start",map:room.map,mode:room.mode,competitive:room.competitive,round:1,score:room.match.score,players:room.players.map(p=>({id:p.id,team:p.team}))});}
      return new Response(null,{status:101,webSocket:client});
    }
    return new Response("Not found",{status:404});
  }
  async matchmakingFetch(request,url){
    const key="matchmaking_state";let state=await this.state.storage.get(key)||{entries:[],ready:null,results:{}};
    const body=request.method==="POST"?await request.json().catch(()=>({})):({}),user=body.user||{},id=String(user.id||body.userId||"");
    if(url.pathname==="/mm/queue"&&request.method==="POST"){
      if(!id)return json({error:"Не удалось определить игрока."},400);
      if(state.ready?.players?.[id])return json({error:"Ожидай подтверждения найденного матча."},409);
      delete state.results[id];
      const mode=body.mode==="4v4"?"4v4":"1v1";
      if(!state.entries.some(p=>p.id===id))state.entries.push({id,username:String(user.username||"Игрок"),mode,elo:Math.max(0,Number(user.competitive_elo)||1000),joinedAt:Date.now()});
      await this.state.storage.put(key,state);await this.tryMatchmaking(state,key);
      return json({status:state.ready?.players?.[id]?"ready":"searching",count:state.entries.filter(p=>p.mode===mode).length});
    }
    if(url.pathname==="/mm/cancel"&&request.method==="POST"){
      state.entries=state.entries.filter(p=>p.id!==id);
      if(state.ready?.players?.[id]){const accepted=Object.values(state.ready.players).filter(p=>p.accepted).map(p=>p.entry);for(const p of accepted)if(!state.entries.some(e=>e.id===p.id))state.entries.push({...p,joinedAt:Date.now()});state.ready=null;await this.state.storage.deleteAlarm();}
      delete state.results[id];await this.state.storage.put(key,state);await this.tryMatchmaking(state,key);return json({ok:true});
    }
    if(url.pathname==="/mm/status"&&request.method==="POST"){
      if(state.results?.[id])return json({status:"found",...state.results[id]});
      if(state.ready?.players?.[id])return json({status:"ready",expiresAt:state.ready.expiresAt,accepted:!!state.ready.players[id].accepted,players:Object.keys(state.ready.players).length});
      const entry=state.entries.find(p=>p.id===id);return json({status:entry?"searching":"idle",position:entry?state.entries.filter(p=>p.mode===entry.mode&&p.joinedAt<=entry.joinedAt).length:0,players:entry?state.entries.filter(p=>p.mode===entry.mode).length:0});
    }
    if(url.pathname==="/mm/ready"&&request.method==="POST"){
      const player=state.ready?.players?.[id];if(!player)return json({error:"Подтверждение уже недоступно."},404);
      player.accepted=body.accepted===true;
      if(!player.accepted){const accepted=Object.values(state.ready.players).filter(p=>p.accepted).map(p=>p.entry);for(const p of accepted)if(!state.entries.some(e=>e.id===p.id))state.entries.push({...p,joinedAt:Date.now()});state.ready=null;await this.state.storage.deleteAlarm();await this.state.storage.put(key,state);await this.tryMatchmaking(state,key);return json({status:"cancelled"});}
      if(Object.values(state.ready.players).every(p=>p.accepted)){
        const ready=state.ready;state.ready=null;await this.state.storage.deleteAlarm();
        try{
          const code=Array.from(crypto.getRandomValues(new Uint8Array(6)),b=>"ABCDEFGHJKLMNPQRSTUVWXYZ23456789"[b%32]).join("");
          const players=ready.group.slice().sort((a,b)=>a.elo-b.elo),teams=new Map();players.forEach((p,i)=>teams.set(p.id,i%2===0?"CT":"T"));
          const first=players[0],stub=this.env.ROOMS.get(this.env.ROOMS.idFromName(code));
          let response=await stub.fetch("https://room.internal/create",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({code,mode:ready.mode,competitive:ready.mode==="4v4",autoStart:true,map:["factory","urban","sandstone"][crypto.getRandomValues(new Uint32Array(1))[0]%3],player:{id:first.id,username:first.username,team:teams.get(first.id)}})});
          if(!response.ok)throw new Error("create room failed");
          let roomData=await response.json();
          for(const p of players.slice(1)){response=await stub.fetch("https://room.internal/join",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({code,player:{id:p.id,username:p.username,team:teams.get(p.id)}})});if(!response.ok)throw new Error("join room failed");roomData=await response.json();}
          for(const p of players){const ticket=randomToken();await stub.fetch("https://room.internal/ticket",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({playerId:p.id,ticket})});state.results[p.id]={room:roomData.room,wsPath:"/api/rooms/"+code+"/ws",wsTicket:ticket,playerId:p.id};}
        }catch(error){for(const p of ready.group)state.entries.push({...p,joinedAt:Date.now()});}
      }
      await this.state.storage.put(key,state);return json({status:state.results[id]?"found":"ready",...(state.results[id]||{}),expiresAt:state.ready?.expiresAt||null});
    }
    return json({error:"Not found"},404);
  }
  async tryMatchmaking(state,key){
    if(state.ready)return;
    for(const mode of ["4v4","1v1"]){const size=mode==="4v4"?8:2,group=state.entries.filter(p=>p.mode===mode).sort((a,b)=>a.joinedAt-b.joinedAt);if(group.length<size)continue;
      const selected=group.slice(0,size);state.entries=state.entries.filter(p=>!selected.some(x=>x.id===p.id));
      state.ready={mode,group:selected,expiresAt:Date.now()+15000,players:Object.fromEntries(selected.map(p=>[p.id,{entry:p,accepted:false}]))};
      await this.state.storage.put(key,state);await this.state.storage.setAlarm(state.ready.expiresAt);return;
    }await this.state.storage.put(key,state);
  }
  async alarm(){
    const room=await this.state.storage.get("room");
    if(room?.match?.roundEndedAt&&!room.match.started){
      if(room.match.score.CT>=13||room.match.score.T>=13)return;
      room.match.round=(room.match.round||1)+1;room.match.started=true;room.match.roundEndedAt=null;
      room.match.alive=Object.fromEntries(room.players.map(p=>[p.id,true]));
      await this.state.storage.put("room",room);
      this.broadcast({type:"round_start",round:room.match.round,score:room.match.score});
      return;
    }
    const key="matchmaking_state",state=await this.state.storage.get(key);
    if(!state?.ready)return;
    const accepted=Object.values(state.ready.players).filter(p=>p.accepted).map(p=>p.entry);
    for(const p of accepted)if(!state.entries.some(e=>e.id===p.id))state.entries.push({...p,joinedAt:Date.now()});
    state.ready=null;await this.state.storage.put(key,state);await this.tryMatchmaking(state,key);
  }
  async finishDuel(room,winnerTeam){
    if(!room?.duelId||room.duelCompleted)return;
    const winner=room.players.find(p=>p.team===winnerTeam),loser=room.players.find(p=>p.team!==winnerTeam);
    if(!winner||!loser)return;
    const now=Math.floor(Date.now()/1000),duelId=room.duelId;
    const duel=await this.env.DB.prepare("SELECT challenger_id,challenged_id FROM duels WHERE id=?1 AND status='accepted'").bind(duelId).first();
    if(!duel)return;
    const challenger=room.players.find(p=>p.id===duel.challenger_id),challenged=room.players.find(p=>p.id===duel.challenged_id);
    if(!challenger||!challenged)return;
    await this.env.DB.batch([
      this.env.DB.prepare("UPDATE users SET wins=wins+1,kills=kills+?3,deaths=deaths+?4 WHERE id=?1 AND EXISTS (SELECT 1 FROM duels WHERE id=?2 AND status='accepted')").bind(winner.id,duelId,Number(room.match.kills?.[winner.id])||0,Number(room.match.deaths?.[winner.id])||0),
      this.env.DB.prepare("UPDATE users SET losses=losses+1,kills=kills+?3,deaths=deaths+?4 WHERE id=?1 AND EXISTS (SELECT 1 FROM duels WHERE id=?2 AND status='accepted')").bind(loser.id,duelId,Number(room.match.kills?.[loser.id])||0,Number(room.match.deaths?.[loser.id])||0),
      this.env.DB.prepare("UPDATE duels SET status='completed',winner_id=?2,loser_id=?3,challenger_kills=?4,challenged_kills=?5,challenger_deaths=?6,challenged_deaths=?7,updated_at=?1 WHERE id=?8 AND status='accepted'").bind(now,winner.id,loser.id,Number(room.match.kills?.[challenger.id])||0,Number(room.match.kills?.[challenged.id])||0,Number(room.match.deaths?.[challenger.id])||0,Number(room.match.deaths?.[challenged.id])||0,duelId)
    ]);
    room.duelCompleted=true;
    await this.state.storage.put("room",room);
    this.broadcast({type:"duel_completed",duelId,winnerId:winner.id,loserId:loser.id});
  }
  async onMessage(id,raw){
    let msg;try{msg=JSON.parse(raw);}catch{return;}
    if(!msg||typeof msg!=="object")return;
    if(msg.type==="leave"){
      this.sockets.delete(id);const room=await this.state.storage.get("room");if(!room)return;
      room.players=room.players.filter(p=>p.id!==id);if(room.match?.alive)delete room.match.alive[id];
      await this.state.storage.put("room",room);this.broadcast({type:"presence",playerId:id,online:false,room:safeRoom(room)});return;
    }
    if(msg.type==="state"){
      this.broadcast({type:"state",playerId:id,x:clampNum(msg.x,-500,500),y:clampNum(msg.y,-20,50),z:clampNum(msg.z,-500,500),yaw:clampNum(msg.yaw,-Math.PI*8,Math.PI*8),pitch:clampNum(msg.pitch,-1.55,1.55),moving:!!msg.moving,eyeHeight:clampNum(msg.eyeHeight,1,1.9),crouching:!!msg.crouching,grounded:msg.grounded!==false,weapon:clampNum(msg.weapon,0,10),health:clampNum(msg.health,0,100),armor:clampNum(msg.armor,0,100),ammo:clampNum(msg.ammo,0,200),reserve:clampNum(msg.reserve,0,500),alive:msg.alive!==false},id);return;
    }
    if(msg.type==="action"&&msg.action==="start"){
      const room=await this.state.storage.get("room");if(!room||room.hostId!==id||room.match?.started)return;
      if(room.competitive&&(room.players.length!==8||room.players.filter(p=>p.team==="CT").length!==4||room.players.filter(p=>p.team==="T").length!==4)){this.sockets.get(id)?.send(JSON.stringify({type:"match_error",error:"Для соревновательного матча нужны 8 игроков: 4 КТ и 4 Т."}));return;}
      room.match={started:true,round:1,score:{CT:0,T:0},alive:Object.fromEntries(room.players.map(p=>[p.id,true])),kills:{},deaths:{},finalized:false};
      await this.state.storage.put("room",room);this.broadcast({type:"match_start",map:room.map,mode:room.mode,competitive:room.competitive,round:1,score:room.match.score,players:room.players.map(p=>({id:p.id,team:p.team}))});return;
    }
    if(msg.type==="death"){
      const room=await this.state.storage.get("room"),match=room?.match;if(!room||!match?.started||!match.alive?.[id])return;
      match.alive[id]=false;match.deaths[id]=(match.deaths?.[id]||0)+1;const killerId=String(msg.killerId||"");
      if(killerId&&killerId!==id&&room.players.some(p=>p.id===killerId))match.kills[killerId]=(match.kills[killerId]||0)+1;
      await this.state.storage.put("room",room);this.broadcast({type:"player_death",playerId:id,killerId:killerId||null,kills:match.kills});
      const alive={CT:0,T:0};for(const p of room.players)if(match.alive[p.id])alive[p.team]=(alive[p.team]||0)+1;
      if(alive.CT===0||alive.T===0){const winner=alive.CT===0?"T":"CT";match.score[winner]=(match.score[winner]||0)+1;match.started=false;match.roundEndedAt=Date.now()+2300;await this.state.storage.put("room",room);if(match.score.CT>=13||match.score.T>=13){match.roundEndedAt=null;if(room.duelId)await this.finishDuel(room,match.score.CT>match.score.T?"CT":"T");if(room.competitive)await this.finishCompetitive(room,match.score.CT>match.score.T?"CT":"T");}else await this.state.storage.setAlarm(match.roundEndedAt);this.broadcast({type:"round_end",winner,round:match.round,score:match.score,kills:match.kills});}return;
    }
    if(msg.type==="round_timeout"){
      const room=await this.state.storage.get("room"),match=room?.match;if(!room||room.hostId!==id||!match?.started)return;
      const alive={CT:0,T:0};for(const p of room.players)if(match.alive[p.id])alive[p.team]=(alive[p.team]||0)+1;
      const winner=alive.CT===alive.T?null:(alive.CT>alive.T?"CT":"T");if(winner)match.score[winner]=(match.score[winner]||0)+1;
      match.started=false;match.roundEndedAt=Date.now()+2300;await this.state.storage.put("room",room);if(match.score.CT>=13||match.score.T>=13){match.roundEndedAt=null;const matchWinner=match.score.CT>match.score.T?"CT":"T";if(room.duelId)await this.finishDuel(room,matchWinner);if(room.competitive)await this.finishCompetitive(room,matchWinner);}else await this.state.storage.setAlarm(match.roundEndedAt);this.broadcast({type:"round_end",winner,round:match.round,score:match.score,kills:match.kills});return;
    }
    if(msg.type==="next_round"){
      const room=await this.state.storage.get("room");if(!room||room.hostId!==id||room.match?.started)return;
      room.match.round=(room.match.round||1)+1;room.match.started=true;room.match.alive=Object.fromEntries(room.players.map(p=>[p.id,true]));
      await this.state.storage.put("room",room);this.broadcast({type:"round_start",round:room.match.round,score:room.match.score});return;
    }
    if(msg.type==="action"&&["fire","hit","reload","weapon"].includes(msg.action)){
      if(msg.action==="hit"){const targetId=String(msg.targetId||""),damage=clampNum(msg.damage,1,100),room=await this.state.storage.get("room");if(!targetId||targetId===id||!this.sockets.has(targetId)||!room?.match?.started||!room.match.alive?.[id]||!room.match.alive?.[targetId])return;this.broadcast({type:"action",playerId:id,action:"hit",targetId,damage,weapon:clampNum(msg.weapon,0,10),zone:msg.zone==="head"?"head":"body",at:Date.now()});}
      else this.broadcast({type:"action",playerId:id,action:msg.action,weapon:clampNum(msg.weapon,0,10),at:Date.now()},id);return;
    }
    if(msg.type==="ping"){const ws=this.sockets.get(id);if(ws&&ws.readyState===1)ws.send(JSON.stringify({type:"pong",at:msg.at}));}
  }
  async finishCompetitive(room,winnerTeam){
    const match=room?.match;if(!room?.competitive||!match||match.finalized||(match.score.CT<13&&match.score.T<13))return;
    const teams={CT:room.players.filter(p=>p.team==="CT"),T:room.players.filter(p=>p.team==="T")};
    if(teams.CT.length!==4||teams.T.length!==4)return;
    match.finalized=true;await this.state.storage.put("room",room);
    const now=Math.floor(Date.now()/1000),matchId=crypto.randomUUID(),winner=teams[winnerTeam],loser=teams[winnerTeam==="CT"?"T":"CT"];
    const all=await this.env.DB.prepare("SELECT id,competitive_elo FROM users WHERE id IN (?,?,?,?,?,?,?,?)").bind(...room.players.map(p=>p.id)).all();
    const rows=new Map((all.results||[]).map(r=>[r.id,r]));
    if(room.players.some(p=>!rows.has(p.id)))return;
    const avg=team=>team.reduce((sum,p)=>sum+(Number(rows.get(p.id).competitive_elo)||1000),0)/4;
    const winAvg=avg(winner),loseAvg=avg(loser),expected=1/(1+Math.pow(10,(loseAvg-winAvg)/400));
    const delta=Math.max(8,Math.round(ELO_K*(1-expected))),statements=[];
    for(const p of room.players){
      const won=p.team===winnerTeam,change=won?delta:-delta;
      const enemyAvg=Math.round(p.team==="CT"?avg(teams.T):avg(teams.CT));
      statements.push(this.env.DB.prepare("UPDATE users SET competitive_elo=MAX(0,competitive_elo+?1),competitive_matches=competitive_matches+1,competitive_wins=competitive_wins+?2,competitive_losses=competitive_losses+?3,calibration_matches=MIN(?4,calibration_matches+1) WHERE id=?5").bind(change,won?1:0,won?0:1,CALIBRATION_MATCHES,p.id));
      statements.push(this.env.DB.prepare("INSERT INTO competitive_match_history (id,user_id,opponent_elo,result,elo_delta,map,score_for,score_against,created_at) VALUES (?1,?2,?3,?4,?5,?6,?7,?8,?9)").bind(matchId,p.id,enemyAvg,won?"win":"loss",change,room.map,won?match.score[winnerTeam]:match.score[winnerTeam==="CT"?"T":"CT"],won?match.score[winnerTeam==="CT"?"T":"CT"]:match.score[winnerTeam],now));
    }
    await this.env.DB.batch(statements);
    this.broadcast({type:"competitive_completed",matchId,winner:winnerTeam,score:match.score,eloDelta:delta});
  }
  onClose(id){this.sockets.delete(id);this.broadcast({type:"presence",playerId:id,online:false});}
  broadcast(data,exceptId=null){
    const raw=JSON.stringify(data);
    for(const [id,ws] of this.sockets){if(id===exceptId)continue;try{if(ws.readyState===1)ws.send(raw);}catch{}}
  }
}
function clampNum(value,min,max){const n=Number(value);return Number.isFinite(n)?Math.max(min,Math.min(max,n)):0;}
function safeRoom(room){return {code:room.code,mode:room.mode,competitive:!!room.competitive,map:room.map,hostId:room.hostId,players:room.players.map(p=>({id:p.id,username:p.username,team:p.team})),maxPlayers:room.mode==="4v4"?8:2};}

export default {
  async fetch(request,env){
    const cors=corsHeaders(request,env);
    if(request.method==="OPTIONS") return new Response(null,{status:204,headers:{...cors,"Access-Control-Max-Age":"86400"}});
    const url=new URL(request.url),path=url.pathname.replace(/\/$/,"")||"/";
    if(request.method==="GET"&&path==="/api/health") return json({ok:true,service:"FABLE STRIKE 2 accounts",build:BUILD_VERSION,pbkdf2Iterations:ITERATIONS},200,cors);
    if(!cors["Access-Control-Allow-Origin"]&&request.headers.has("Origin")) return json({error:"Origin not allowed"},403);
    if(request.method==="GET"&&path==="/assets/custom-map.glb"){
      const upstream=await fetch("https://github.com/kvana6200-bit/fablestrike2/releases/download/maps-v1/untitled.glb",{redirect:"follow"});
      if(!upstream.ok)return json({error:"Не удалось получить карту из GitHub Releases",status:upstream.status},502,cors);
      const headers=new Headers(cors);
      headers.set("Content-Type","model/gltf-binary");
      headers.set("Cache-Control","public, max-age=3600");
      headers.set("Access-Control-Expose-Headers","Content-Length,Content-Type");
      const length=upstream.headers.get("Content-Length");if(length)headers.set("Content-Length",length);
      return new Response(upstream.body,{status:200,headers});
    }
    try{

      if(request.method==="POST"&&["/api/matchmaking/queue","/api/matchmaking/cancel","/api/matchmaking/status","/api/matchmaking/ready"].includes(path)){
        const auth=await authenticatedUser(request,env);if(!auth)return json({error:"Войди в аккаунт для поиска матча."},401,cors);
        const body=await readJson(request),stub=env.ROOMS.get(env.ROOMS.idFromName("GLOBAL_MATCHMAKING"));
        const response=await stub.fetch("https://matchmaking.internal/mm/"+path.split("/").pop(),{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({...body,user:auth.user})});
        const data=await response.json();return json(data,response.status,cors);
      }
      if(request.method==="POST"&&(path==="/api/rooms/create"||path==="/api/rooms/join")){
        const auth=await authenticatedUser(request,env);
        if(!auth)return json({error:"Войди в аккаунт для сетевой игры."},401,cors);
        const body=await readJson(request);
        const creating=path.endsWith("/create");
        const code=creating
          ? Array.from(crypto.getRandomValues(new Uint8Array(6)),b=>"ABCDEFGHJKLMNPQRSTUVWXYZ23456789"[b%32]).join("")
          : String(body.code||"").toUpperCase().replace(/[^A-Z0-9]/g,"").slice(0,8);
        if(!creating&&code.length!==6)return json({error:"Код комнаты должен содержать 6 символов."},400,cors);
        const id=env.ROOMS.idFromName(code),stub=env.ROOMS.get(id);
        const player={id:auth.user.id,username:auth.user.username,team:body.team==="T"?"T":"CT"};
        const payload=path.endsWith("/create")?{code,mode:body.mode,competitive:body.competitive===true,map:body.map,player}:{code,player};
        const response=await stub.fetch("https://room.internal/"+(path.endsWith("/create")?"create":"join"),{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(payload)});
        const data=await response.json();
        if(!response.ok)return json(data,response.status,cors);
        const ticket=randomToken();
        await stub.fetch("https://room.internal/ticket",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({playerId:auth.user.id,ticket})});
        return json({room:data.room,wsPath:"/api/rooms/"+code+"/ws",wsTicket:ticket,playerId:auth.user.id},response.status,cors);
      }
      const wsMatch=path.match(/^\/api\/rooms\/([A-Z0-9]{6})\/ws$/);
      if(wsMatch&&request.headers.get("Upgrade")==="websocket"){
        const ticket=url.searchParams.get("ticket")||"";
        const playerId=url.searchParams.get("player")||"";
        if(!ticket||!playerId)return json({error:"Нет билета подключения."},401,cors);
        const id=env.ROOMS.idFromName(wsMatch[1]),stub=env.ROOMS.get(id);
        const headers=new Headers(request.headers);
        headers.set("X-Player-Id",playerId);headers.set("X-Room-Ticket",ticket);
        return stub.fetch(new Request("https://room.internal/ws",{headers,method:"GET"}));
      }

      if(path==="/api/presence"&&request.method==="POST"){
        const auth=await authenticatedUser(request,env);if(!auth)return json({error:"Войди в аккаунт."},401,cors);
        const now=Math.floor(Date.now()/1000);
        await env.DB.prepare("UPDATE users SET last_seen=?1 WHERE id=?2").bind(now,auth.user.id).run();
        return json({ok:true},200,cors);
      }
      if(path==="/api/friends"&&request.method==="GET"){
        const auth=await authenticatedUser(request,env);if(!auth)return json({error:"Войди в аккаунт."},401,cors);
        const now=Math.floor(Date.now()/1000);
        const friends=await env.DB.prepare("SELECT u.id,u.username,CASE WHEN u.last_seen>?1 THEN 1 ELSE 0 END AS online FROM friends f JOIN users u ON u.id=CASE WHEN f.user_a=?2 THEN f.user_b ELSE f.user_a END WHERE (f.user_a=?2 OR f.user_b=?2) ORDER BY u.username").bind(now-90,auth.user.id).all();
        const requests=await env.DB.prepare("SELECT u.id,u.username FROM friend_requests r JOIN users u ON u.id=r.sender_id WHERE r.receiver_id=?1 AND r.status='pending' ORDER BY r.created_at DESC").bind(auth.user.id).all();
        return json({friends:friends.results||[],requests:requests.results||[]},200,cors);
      }
      if(path==="/api/friends/search"&&request.method==="POST"){
        const auth=await authenticatedUser(request,env);if(!auth)return json({error:"Войди в аккаунт."},401,cors);
        const body=await readJson(request),username=String(body.username||"").trim();
        if(!/^[A-Za-z0-9_]{3,16}$/.test(username))return json({error:"Некорректный никнейм."},400,cors);
        const user=await env.DB.prepare("SELECT id,username FROM users WHERE username_key=?1 AND id<>?2").bind(username.toLowerCase(),auth.user.id).first();
        if(!user)return json({user:null},200,cors);
        const relation=await env.DB.prepare("SELECT id FROM friends WHERE (user_a=?1 AND user_b=?2) OR (user_a=?2 AND user_b=?1) UNION SELECT id FROM friend_requests WHERE (sender_id=?1 AND receiver_id=?2) OR (sender_id=?2 AND receiver_id=?1) LIMIT 1").bind(auth.user.id,user.id).first();
        return json({user:relation?null:{id:user.id,username:user.username,online:false}},200,cors);
      }
      if(path==="/api/friends/add"&&request.method==="POST"){
        const auth=await authenticatedUser(request,env);if(!auth)return json({error:"Войди в аккаунт."},401,cors);
        const body=await readJson(request),other=String(body.userId||"");
        if(!other||other===auth.user.id)return json({error:"Нельзя добавить этот аккаунт."},400,cors);
        const exists=await env.DB.prepare("SELECT id FROM users WHERE id=?1").bind(other).first();if(!exists)return json({error:"Игрок не найден."},404,cors);
        const [friend,requestRow]=await Promise.all([
          env.DB.prepare("SELECT id FROM friends WHERE user_a=?1 AND user_b=?2").bind(auth.user.id,other).first(),
          env.DB.prepare("SELECT id FROM friend_requests WHERE (sender_id=?1 AND receiver_id=?2) OR (sender_id=?2 AND receiver_id=?1)").bind(auth.user.id,other).first()
        ]);
        if(friend||requestRow)return json({error:"Заявка или дружба уже существует."},409,cors);
        await env.DB.prepare("INSERT INTO friend_requests (id,sender_id,receiver_id,status,created_at) VALUES (?1,?2,?3,'pending',?4)").bind(crypto.randomUUID(),auth.user.id,other,Math.floor(Date.now()/1000)).run();
        return json({ok:true},201,cors);
      }
      if(path==="/api/friends/accept"&&request.method==="POST"){
        const auth=await authenticatedUser(request,env);if(!auth)return json({error:"Войди в аккаунт."},401,cors);
        const body=await readJson(request),other=String(body.userId||"");
        const req=await env.DB.prepare("SELECT id FROM friend_requests WHERE sender_id=?1 AND receiver_id=?2 AND status='pending'").bind(other,auth.user.id).first();
        if(!req)return json({error:"Заявка не найдена."},404,cors);
        const [a,b]=[auth.user.id,other].sort();
        await env.DB.batch([
          env.DB.prepare("INSERT OR IGNORE INTO friends (id,user_a,user_b,created_at) VALUES (?1,?2,?3,?4)").bind(crypto.randomUUID(),a,b,Math.floor(Date.now()/1000)),
          env.DB.prepare("DELETE FROM friend_requests WHERE id=?1").bind(req.id)
        ]);
        return json({ok:true},200,cors);
      }
      if(path==="/api/friends/decline"&&request.method==="POST"){
        const auth=await authenticatedUser(request,env);if(!auth)return json({error:"Войди в аккаунт."},401,cors);
        const body=await readJson(request),other=String(body.userId||"");
        await env.DB.prepare("DELETE FROM friend_requests WHERE sender_id=?1 AND receiver_id=?2 AND status='pending'").bind(other,auth.user.id).run();
        return json({ok:true},200,cors);
      }
      if(path==="/api/friends/remove"&&request.method==="POST"){
        const auth=await authenticatedUser(request,env);if(!auth)return json({error:"Войди в аккаунт."},401,cors);
        const body=await readJson(request),other=String(body.userId||"");
        const [a,b]=[auth.user.id,other].sort();
        await env.DB.prepare("DELETE FROM friends WHERE user_a=?1 AND user_b=?2").bind(a,b).run();
        return json({ok:true},200,cors);
      }

      if(path==="/api/profile"&&request.method==="GET"){
        const auth=await authenticatedUser(request,env);if(!auth)return json({error:"Войди в аккаунт."},401,cors);
        const id=String(url.searchParams.get("userId")||"");
        if(!id)return json({error:"Не указан игрок."},400,cors);
        const row=await env.DB.prepare("SELECT id,username,created_at,wins,losses,kills,deaths,last_seen,competitive_elo,competitive_matches,competitive_wins,competitive_losses,calibration_matches FROM users WHERE id=?1").bind(id).first();
        if(!row)return json({error:"Игрок не найден."},404,cors);
        const friend=await env.DB.prepare("SELECT id FROM friends WHERE (user_a=?1 AND user_b=?2) OR (user_a=?2 AND user_b=?1)").bind(auth.user.id,id).first();
        if(id!==auth.user.id&&!friend)return json({error:"Профили доступны только друзьям."},403,cors);
        const wins=Number(row.wins)||0,losses=Number(row.losses)||0;
        const elo=Number(row.competitive_elo)||1000,calibration=Number(row.calibration_matches)||0;
        return json({profile:{id:row.id,username:row.username,createdAt:row.created_at,online:Number(row.last_seen||0)>Math.floor(Date.now()/1000)-90,wins,losses,kills:Number(row.kills)||0,deaths:Number(row.deaths)||0,matches:wins+losses,winRate:wins+losses?Math.round(wins/(wins+losses)*100):0,ratio:losses?Number((wins/losses).toFixed(2)):(wins?Number(wins.toFixed(2)):0),competitive:{elo,level:rankLevel(elo),...rankProgress(elo),matches:Number(row.competitive_matches)||0,wins:Number(row.competitive_wins)||0,losses:Number(row.competitive_losses)||0,calibrationMatches:calibration,calibrated:calibration>=CALIBRATION_MATCHES}}},200,cors);
      }
      if(path==="/api/competitive/leaderboard"&&request.method==="GET"){
        const rows=await env.DB.prepare("SELECT id,username,competitive_elo,competitive_matches,competitive_wins,competitive_losses,calibration_matches FROM users WHERE competitive_matches>0 AND calibration_matches>=10 ORDER BY competitive_elo DESC,competitive_wins DESC,username ASC LIMIT 100").all();
        return json({players:(rows.results||[]).map((r,i)=>({place:i+1,id:r.id,username:r.username,elo:Number(r.competitive_elo)||1000,level:rankLevel(r.competitive_elo),matches:Number(r.competitive_matches)||0,wins:Number(r.competitive_wins)||0,losses:Number(r.competitive_losses)||0,calibrated:Number(r.calibration_matches)>=CALIBRATION_MATCHES}))},200,cors);
      }
      if(path==="/api/competitive/history"&&request.method==="GET"){
        const auth=await authenticatedUser(request,env);if(!auth)return json({error:"Войди в аккаунт."},401,cors);
        const rows=await env.DB.prepare("SELECT id,opponent_elo,result,elo_delta,map,score_for,score_against,created_at FROM competitive_match_history WHERE user_id=?1 ORDER BY created_at DESC LIMIT 20").bind(auth.user.id).all();
        return json({history:rows.results||[]},200,cors);
      }
      if(path==="/api/duels"&&request.method==="GET"){
        const auth=await authenticatedUser(request,env);if(!auth)return json({error:"Войди в аккаунт."},401,cors);
        await env.DB.prepare("UPDATE duels SET status='expired',updated_at=?1 WHERE status IN ('pending','accepted') AND expires_at<=?1").bind(Math.floor(Date.now()/1000)).run();
        const rows=await env.DB.prepare("SELECT d.id,d.challenger_id,d.challenged_id,d.status,d.room_code,d.winner_id,d.loser_id,d.challenger_kills,d.challenged_kills,d.challenger_deaths,d.challenged_deaths,d.created_at,d.updated_at,d.expires_at,u.username AS opponent FROM duels d JOIN users u ON u.id=CASE WHEN d.challenger_id=?1 THEN d.challenged_id ELSE d.challenger_id END WHERE d.challenger_id=?1 OR d.challenged_id=?1 ORDER BY d.created_at DESC LIMIT 50").bind(auth.user.id).all();
        return json({duels:(rows.results||[]).map(d=>({...d,incoming:d.challenged_id===auth.user.id,result:d.status==="completed"?(d.winner_id===auth.user.id?"WIN":"LOSS"):null}))},200,cors);
      }
      if(path==="/api/duels/create"&&request.method==="POST"){
        const auth=await authenticatedUser(request,env);if(!auth)return json({error:"Войди в аккаунт."},401,cors);
        const body=await readJson(request),other=String(body.userId||"");
        if(!other||other===auth.user.id)return json({error:"Нельзя вызвать этот аккаунт."},400,cors);
        await env.DB.prepare("UPDATE duels SET status='expired',updated_at=?1 WHERE status IN ('pending','accepted') AND expires_at<=?1").bind(Math.floor(Date.now()/1000)).run();
        const friendship=await env.DB.prepare("SELECT id FROM friends WHERE (user_a=?1 AND user_b=?2) OR (user_a=?2 AND user_b=?1)").bind(auth.user.id,other).first();
        if(!friendship)return json({error:"Вызвать на дуэль можно только друга."},403,cors);
        const active=await env.DB.prepare("SELECT id FROM duels WHERE ((challenger_id=?1 AND challenged_id=?2) OR (challenger_id=?2 AND challenged_id=?1)) AND status IN ('pending','accepted') AND expires_at>?3 LIMIT 1").bind(auth.user.id,other,Math.floor(Date.now()/1000)).first();
        if(active)return json({error:"У вас уже есть активное приглашение или дуэль."},409,cors);
        const target=await env.DB.prepare("SELECT id FROM users WHERE id=?1").bind(other).first();if(!target)return json({error:"Игрок не найден."},404,cors);
        const now=Math.floor(Date.now()/1000),id=crypto.randomUUID();
        try{await env.DB.prepare("INSERT INTO duels (id,challenger_id,challenged_id,status,created_at,updated_at,expires_at) VALUES (?1,?2,?3,'pending',?4,?4,?5)").bind(id,auth.user.id,other,now,now+86400).run();}
        catch{return json({error:"У вас уже есть активное приглашение или дуэль."},409,cors);}
        return json({ok:true,id},201,cors);
      }
      if(path==="/api/duels/accept"&&request.method==="POST"){
        const auth=await authenticatedUser(request,env);if(!auth)return json({error:"Войди в аккаунт."},401,cors);
        const body=await readJson(request),duelId=String(body.duelId||"");
        const duel=await env.DB.prepare("SELECT * FROM duels WHERE id=?1 AND challenged_id=?2 AND status='pending' AND expires_at>?3").bind(duelId,auth.user.id,Math.floor(Date.now()/1000)).first();
        if(!duel)return json({error:"Приглашение не найдено или уже истекло."},404,cors);
        const code=Array.from(crypto.getRandomValues(new Uint8Array(6)),b=>"ABCDEFGHJKLMNPQRSTUVWXYZ23456789"[b%32]).join("");
        const stub=env.ROOMS.get(env.ROOMS.idFromName(code));
        const player={id:auth.user.id,username:auth.user.username,team:"CT"};
        const created=await stub.fetch("https://room.internal/create",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({code,mode:"1v1",map:"factory",player,duelId})});
        const roomData=await created.json();if(!created.ok)return json(roomData,created.status,cors);
        const ticket=randomToken();
        await stub.fetch("https://room.internal/ticket",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({playerId:auth.user.id,ticket})});
        const now=Math.floor(Date.now()/1000);
        const updated=await env.DB.prepare("UPDATE duels SET status='accepted',room_code=?1,updated_at=?2 WHERE id=?3 AND challenged_id=?4 AND status='pending'").bind(code,now,duelId,auth.user.id).run();
        if(!updated.meta?.changes)return json({error:"Приглашение уже обработано."},409,cors);
        return json({ok:true,room:roomData.room,wsPath:"/api/rooms/"+code+"/ws",wsTicket:ticket,playerId:auth.user.id},200,cors);
      }
      if(path==="/api/duels/decline"&&request.method==="POST"){
        const auth=await authenticatedUser(request,env);if(!auth)return json({error:"Войди в аккаунт."},401,cors);
        const body=await readJson(request),duelId=String(body.duelId||"");
        const result=await env.DB.prepare("UPDATE duels SET status='declined',updated_at=?1 WHERE id=?2 AND challenged_id=?3 AND status='pending'").bind(Math.floor(Date.now()/1000),duelId,auth.user.id).run();
        if(!result.meta?.changes)return json({error:"Приглашение не найдено."},404,cors);
        return json({ok:true},200,cors);
      }
      if(path==="/api/duels/cancel"&&request.method==="POST"){
        const auth=await authenticatedUser(request,env);if(!auth)return json({error:"Войди в аккаунт."},401,cors);
        const body=await readJson(request),duelId=String(body.duelId||"");
        const result=await env.DB.prepare("UPDATE duels SET status='cancelled',updated_at=?1 WHERE id=?2 AND challenger_id=?3 AND status='pending'").bind(Math.floor(Date.now()/1000),duelId,auth.user.id).run();
        if(!result.meta?.changes)return json({error:"Приглашение не найдено."},404,cors);
        return json({ok:true},200,cors);
      }
      if(request.method==="POST"&&path==="/api/register"){
        const body=await readJson(request),username=String(body.username||"").trim(),password=String(body.password||"");
        if(!/^[A-Za-z0-9_]{3,16}$/.test(username))return json({error:"Ник: 3–16 латинских букв, цифр или _."},400,cors);
        if(password.length<8||password.length>128)return json({error:"Пароль должен содержать от 8 до 128 символов."},400,cors);
        const exists=await env.DB.prepare("SELECT id FROM users WHERE username_key=?1").bind(username.toLowerCase()).first();
        if(exists)return json({error:"Этот никнейм уже занят."},409,cors);
        const id=crypto.randomUUID(),salt=toHex(crypto.getRandomValues(new Uint8Array(16))),hash=await passwordHash(password,salt),now=Math.floor(Date.now()/1000);
        await env.DB.prepare("INSERT INTO users (id,username,username_key,password_salt,password_hash,created_at) VALUES (?1,?2,?3,?4,?5,?6)").bind(id,username,username.toLowerCase(),salt,hash,now).run();
        const user=await env.DB.prepare("SELECT id,username,created_at,wins,losses,kills,deaths,competitive_elo,competitive_matches,competitive_wins,competitive_losses,calibration_matches FROM users WHERE id=?1").bind(id).first();
        const token=await issueSession(env,user);
        return json({token,user:safeUser(user)},201,cors);
      }
      if(request.method==="POST"&&path==="/api/login"){
        const body=await readJson(request),username=String(body.username||"").trim(),password=String(body.password||"");
        if(!/^[A-Za-z0-9_]{3,16}$/.test(username)||password.length<1||password.length>128)return json({error:"Неверный никнейм или пароль."},400,cors);
        const row=await env.DB.prepare("SELECT id,username,username_key,password_salt,password_hash,created_at,wins,losses,kills,deaths,competitive_elo,competitive_matches,competitive_wins,competitive_losses,calibration_matches FROM users WHERE username_key=?1").bind(username.toLowerCase()).first();
        if(!row)return json({error:"Неверный никнейм или пароль."},401,cors);
        const candidate=await passwordHash(password,row.password_salt);
        const a=fromHex(candidate),b=fromHex(row.password_hash);let diff=a.length^b.length;for(let i=0;i<Math.min(a.length,b.length);i++)diff|=a[i]^b[i];
        if(diff!==0)return json({error:"Неверный никнейм или пароль."},401,cors);
        const token=await issueSession(env,row);
        return json({token,user:safeUser(row)},200,cors);
      }
      if(path==="/api/me"&&request.method==="GET"){
        const auth=await authenticatedUser(request,env);if(!auth)return json({error:"Сессия истекла. Войди снова."},401,cors);
        return json({user:safeUser(auth.user)},200,cors);
      }
      if(path==="/api/logout"&&request.method==="POST"){
        const auth=await authenticatedUser(request,env);
        if(auth)await env.DB.prepare("DELETE FROM sessions WHERE token_hash=?1").bind(auth.tokenHash).run();
        return json({ok:true},200,cors);
      }
      return json({error:"Not found"},404,cors);
    }catch(error){
      console.error("FABLE STRIKE API error:", error?.name || "Error", error?.message || String(error));
      if(String(error&&error.message||"").includes("JSON"))return json({error:"Некорректный JSON."},400,cors);
      return json({error:"Внутренняя ошибка сервера."},500,cors);
    }
  }
};
