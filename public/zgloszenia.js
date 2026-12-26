// Formularz „Zgłoś błąd” przy arkuszach i strona /zgloszenia do czytania zgłoszeń (na osobne hasło).
{
const $=i=>document.getElementById(i),box=$('blad'),form=$('blad-f'),msg=$('blad-m');
const call=(method,body,head={})=>fetch('/api/blad',{method,headers:{...(body&&{'content-type':'application/json'}),...head},body:body&&JSON.stringify(body)});
let sheet='',sent=null;

const view=ok=>{form.hidden=ok;$('blad-ok').hidden=!ok};
$('sheet').addEventListener('click',e=>{
  const b=e.target.closest('.zgl');if(!b)return;
  const row=b.closest('.task');
  if(sheet!==row.dataset.p){form.reset();sheet=row.dataset.p}
  $('blad-a').textContent=$('seg').querySelector('[aria-pressed=true]').textContent+', '+row.querySelector('b').textContent;
  msg.textContent='';view(false);box.showModal();$('blad-n').focus();
});
for(const b of box.querySelectorAll('.zamknij'))b.onclick=()=>box.close();
box.addEventListener('click',e=>{if(e.target===box&&!$('blad-o').value)box.close()});

form.addEventListener('submit',async e=>{
  e.preventDefault();
  const opis=$('blad-o').value.trim(),b=$('blad-w');
  if(opis.length<5){msg.textContent='Napisz chociaż kilka słów, co jest nie tak.';$('blad-o').focus();return}
  b.disabled=true;msg.textContent='Wysyłam…';
  try{
    const r=await call('POST',{arkusz:sheet,zadanie:$('blad-n').value.trim(),opis,strona:form.elements.strona.value});
    if(r.status===429)msg.textContent='Za dużo zgłoszeń naraz. Spróbuj za godzinę.';
    else if(!r.ok)throw 0;
    else{sent=await r.json();form.reset();$('blad-t').textContent='Dzięki! Zgłoszenie poszło.';$('blad-c').hidden=!sent.id;view(true);$('blad-ok').querySelector('.zamknij').focus()}
  }catch{msg.textContent='Nie udało się wysłać. Tekst został, spróbuj jeszcze raz.'}
  b.disabled=false;
});
$('blad-c').onclick=async()=>{
  const ok=await call('DELETE',{id:sent.id,klucz:sent.klucz}).then(r=>r.ok,()=>false);
  $('blad-t').textContent=ok?'Zgłoszenie cofnięte.':'Nie udało się cofnąć. Spróbuj jeszcze raz.';$('blad-c').hidden=ok;
};

// Czytanie zgłoszeń. Treść wpisują obcy ludzie, więc trafia na stronę tylko jako zwykły tekst.
const code=()=>{try{return localStorage.getItem('zgloszenia-haslo')||''}catch{return''}},head=()=>({'x-haslo':encodeURIComponent(code())});
const el=(t,c,s)=>{const x=document.createElement(t);if(c)x.className=c;if(s!=null)x.textContent=s;return x};
const POZ={podstawa:'Podstawa',rozszerzenie:'Rozszerzenie',proste:'proste',srednie:'średnie',ciezkie:'ciężkie'};
function item(z){
  const d=el('div','task'+(z.gotowe?' done':'')),l=el('div'),[,,p,t,f]=z.arkusz.split('/');
  let name=f;try{name=decodeURIComponent(f)}catch{}
  const nr=name.match(/-(\d+)\.pdf$/i);
  l.append(el('b','',`${POZ[p]}, ${nr?`Arkusz ${Number(nr[1])} – ${POZ[t]}`:name}${z.zadanie?`, zadanie ${z.zadanie}`:''}`),el('p','opis',z.opis),el('p','note',new Date(z.czas).toLocaleString('pl',{dateStyle:'medium',timeStyle:'short'})));
  const a=el('div','acts'),pdf=el('a','btn','Arkusz'),b=el('button','btn',z.gotowe?'Przywróć':'Załatwione');
  pdf.href=z.arkusz;pdf.target='_blank';pdf.rel='noopener';
  b.onclick=async()=>{b.disabled=true;const r=await call('PATCH',{id:z.id,gotowe:!z.gotowe},head()).catch(()=>null);if(r?.ok)read();else{b.disabled=false;b.textContent='Nie wyszło, jeszcze raz'}};
  a.append(pdf,b);d.append(l,a);return d;
}
// Skrót w nagłówku i liczba w tytule karty. Widać je tylko w przeglądarce, w której zapisano hasło.
function forget(){try{localStorage.removeItem('zgloszenia-haslo')}catch{}$('t-zgloszenia').hidden=true}
function shortcut(n){const a=$('t-zgloszenia');a.hidden=false;a.textContent=`Zgłoszenia: ${n}`;if(!$('zgloszenia-p').hidden)document.title=(n?`(${n}) `:'')+'Zgłoszenia, tryknothe'}
const ICON='data:image/svg+xml,'+encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><rect width="32" height="32" rx="6" fill="#e8834a"/><path d="M16 6v12M16 24.5v.5" stroke="#111" stroke-width="5" stroke-linecap="round"/></svg>');
function icon(on){let l=document.querySelector('link[rel=icon]');if(!l){if(!on)return;l=el('link');l.rel='icon';document.head.append(l)}l.href=on?ICON:'data:,'}
// Sieci zablokowane po 3 błędnych hasłach. Numer widzi też zablokowana osoba.
function block(z){
  const d=el('div','task'),l=el('div'),a=el('div','acts'),b=el('button','btn','Odblokuj'),t=x=>new Date(x).toLocaleString('pl',{dateStyle:'medium',timeStyle:'short'});
  l.append(el('b','',`Numer ${z.numer}`),el('p','note',`${z.gdzie==='pomoc'?'Pomoc w zadaniu':'Zgłoszenia'}, blokada do ${t(z.koniec)}`));
  b.onclick=async()=>{b.disabled=true;const r=await call('PATCH',{odblokuj:z.numer},head()).catch(()=>null);if(r?.ok||r?.status===404)read();else{b.disabled=false;b.textContent='Nie wyszło, jeszcze raz'}};
  a.append(b);d.append(l,a);return d;
}
async function read(){
  const out=$('zgl-l'),say=$('zgl-m');icon(true);say.textContent='Wczytuję…';
  try{
    const r=await call('GET',null,head());
    if(r.status===401||r.status===423){forget();out.replaceChildren();$('zgl-n').hidden=true;say.textContent=wrong(await r.json())||'Podaj hasło do zgłoszeń.';$('zgl-f').hidden=r.status===423;return}
    if(r.status===503&&(await r.clone().json()).error==='not_configured'){out.replaceChildren();$('zgl-f').hidden=true;say.textContent='Zamknięte. Najpierw ustaw w Cloudflare sekret HASLO_ZGLOSZENIA.';return}
    if(!r.ok)throw 0;
    const {lista,blokady}=await r.json(),open=lista.filter(z=>!z.gotowe),old=lista.filter(z=>z.gotowe);
    $('zgl-f').hidden=true;say.textContent=open.length?'Tyle czeka na sprawdzenie. Najnowsze są na górze.':'Czysto, nic nie czeka na sprawdzenie.';
    shortcut(open.length);
    $('zgl-n').hidden=false;$('zgl-n').querySelector('b').textContent=open.length;
    const box=el('details');box.append(el('summary','',`Załatwione (${old.length})`),...old.map(item));
    const bl=el('div','blok');bl.append(el('h2','','Zablokowani'),...(blokady.length?blokady.map(block):[el('p','note','Nikt nie jest zablokowany.')]));
    out.replaceChildren(...open.map(item),...(old.length?[box]:[]),bl);
  }catch{say.textContent='Nie udało się wczytać. Odśwież stronę.'}
}
$('zgl-f').onsubmit=e=>{e.preventDefault();try{localStorage.setItem('zgloszenia-haslo',$('zgl-k').value.trim())}catch{}$('zgl-k').value='';read()};
document.addEventListener('strona',e=>{if(e.detail==='zgloszenia')read();else icon(false)});
if(!$('zgloszenia-p').hidden)read();
else if(code())call('GET',null,head()).then(r=>{if(r.status===401||r.status===423)forget();return r.ok?r.json():null}).then(d=>{if(d)shortcut(d.lista.filter(z=>!z.gotowe).length)}).catch(()=>{});
}
