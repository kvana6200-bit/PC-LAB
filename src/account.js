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
  currentUser=null;formView.hidden=false;profileView.hidden=true;
  $("accountName").textContent="ГОСТЬ";
  $("accountStatus").textContent="ВОЙТИ В АККАУНТ";
  $("accountAvatar").textContent="P";
  disconnected.hidden=apiReady();
}
async function request(path, options={}){
  const token=sessionStorage.getItem(tokenKey);
  const headers={"Content-Type":"application/json",...(options.headers||{})};
  if(token) headers.Authorization="Bearer "+token;
  const response=await fetch(ACCOUNT_API.replace(/\/$/,"")+path,{...options,headers});
  const data=await response.json().catch(()=>({error:"Сервер вернул некорректный ответ"}));
  if(!response.ok) throw new Error(data.error||"Ошибка сервера ("+response.status+")");
  return data;
}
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
    sessionStorage.setItem(tokenKey,data.token);showProfile(data.user);showMessage("Готово. Аккаунт подключён.");
    $("accountPassword").value="";
  }catch(error){showMessage(error.message||"Не удалось подключиться.",true);}
  finally{submit.disabled=false;}
});
$("accountLogout").addEventListener("click",async()=>{
  try{if(apiReady())await request("/api/logout",{method:"POST",body:"{}"});}catch{}
  sessionStorage.removeItem(tokenKey);showGuest();setMode("login");showMessage("Ты вышел из аккаунта.");
});
async function restoreSession(){
  showGuest();setMode("login");
  if(!apiReady())return;
  const token=sessionStorage.getItem(tokenKey);if(!token)return;
  try{const data=await request("/api/me",{method:"GET"});if(data.user)showProfile(data.user);else sessionStorage.removeItem(tokenKey);}
  catch{sessionStorage.removeItem(tokenKey);}
}
restoreSession();
