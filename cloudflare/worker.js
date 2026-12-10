const json = (data, status=200, headers={}) => new Response(JSON.stringify(data), {status, headers:{"Content-Type":"application/json; charset=utf-8","Cache-Control":"no-store",...headers}});
const encoder = new TextEncoder();
const SESSION_SECONDS = 7 * 24 * 60 * 60;
const ITERATIONS = 210000;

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
function safeUser(row){return {id:row.id,username:row.username,createdAt:row.created_at,wins:row.wins||0,losses:row.losses||0,kills:row.kills||0,deaths:row.deaths||0};}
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
  const row=await env.DB.prepare("SELECT users.id,users.username,users.created_at,users.wins,users.losses,users.kills,users.deaths FROM sessions JOIN users ON users.id=sessions.user_id WHERE sessions.token_hash=?1 AND sessions.expires_at>?2").bind(hash,now).first();
  return row?{user:row,tokenHash:hash}:null;
}
export default {
  async fetch(request,env){
    const cors=corsHeaders(request,env);
    if(request.method==="OPTIONS") return new Response(null,{status:204,headers:{...cors,"Access-Control-Max-Age":"86400"}});
    const url=new URL(request.url),path=url.pathname.replace(/\/$/,"")||"/";
    if(request.method==="GET"&&path==="/api/health") return json({ok:true,service:"FABLE STRIKE 2 accounts"},200,cors);
    if(!cors["Access-Control-Allow-Origin"]&&request.headers.has("Origin")) return json({error:"Origin not allowed"},403);
    try{
      if(request.method==="POST"&&path==="/api/register"){
        const body=await readJson(request),username=String(body.username||"").trim(),password=String(body.password||"");
        if(!/^[A-Za-z0-9_]{3,16}$/.test(username))return json({error:"Ник: 3–16 латинских букв, цифр или _."},400,cors);
        if(password.length<8||password.length>128)return json({error:"Пароль должен содержать от 8 до 128 символов."},400,cors);
        const exists=await env.DB.prepare("SELECT id FROM users WHERE username_key=?1").bind(username.toLowerCase()).first();
        if(exists)return json({error:"Этот никнейм уже занят."},409,cors);
        const id=crypto.randomUUID(),salt=toHex(crypto.getRandomValues(new Uint8Array(16))),hash=await passwordHash(password,salt),now=Math.floor(Date.now()/1000);
        await env.DB.prepare("INSERT INTO users (id,username,username_key,password_salt,password_hash,created_at) VALUES (?1,?2,?3,?4,?5,?6)").bind(id,username,username.toLowerCase(),salt,hash,now).run();
        const user=await env.DB.prepare("SELECT id,username,created_at,wins,losses,kills,deaths FROM users WHERE id=?1").bind(id).first();
        const token=await issueSession(env,user);
        return json({token,user:safeUser(user)},201,cors);
      }
      if(request.method==="POST"&&path==="/api/login"){
        const body=await readJson(request),username=String(body.username||"").trim(),password=String(body.password||"");
        if(!/^[A-Za-z0-9_]{3,16}$/.test(username)||password.length<1||password.length>128)return json({error:"Неверный никнейм или пароль."},400,cors);
        const row=await env.DB.prepare("SELECT id,username,username_key,password_salt,password_hash,created_at,wins,losses,kills,deaths FROM users WHERE username_key=?1").bind(username.toLowerCase()).first();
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
      console.error("FABLE STRIKE API error name:", error?.name || "unknown");
      console.error("FABLE STRIKE API error message:", error?.message || String(error));
      console.error("FABLE STRIKE API error stack:", error?.stack || "no stack");
      if(String(error&&error.message||"").includes("JSON"))return json({error:"Некорректный JSON."},400,cors);
      return json({error:"Внутренняя ошибка сервера."},500,cors);
    }
  }
};
