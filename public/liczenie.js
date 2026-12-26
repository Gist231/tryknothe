// Liczenie w głowie: jedno zadanie, pole na wynik, dobrze albo źle. Bez punktów i zapisu.
{
const R=(a,b)=>a+Math.floor(Math.random()*(b-a+1));
const pow=(n,k)=>({q:`${n}<sup>${k}</sup>`,say:`${n} do potęgi ${k}`,a:n**k});
const root=(n,k)=>({q:`<span class="rad">${k===3?'<small>3</small>':''}<svg viewBox="0 0 50 100" preserveAspectRatio="none" aria-hidden="true"><path d="M3 62L14 55L28 97L50 2.5" fill="none" stroke="currentColor" stroke-width="5" stroke-linejoin="round" vector-effect="non-scaling-stroke"/></svg>${n**k}</span>`,say:`pierwiastek ${k===3?'trzeciego stopnia ':''}z ${n**k}`,a:n});
const two=(x,s,word,y,a)=>({q:`${x} ${s} ${y}`,say:`${x} ${word} ${y}`,a});
const factors=()=>Math.random()<.5?[R(3,10),R(3,10)]:[R(11,25),R(2,9)];
// Każde działanie wypada równie często. Wszystkie wyniki są całkowite i nieujemne.
const GEN=[
  ()=>{const x=R(11,99),y=R(3,99);return two(x,'+','dodać',y,x+y)},
  ()=>{const x=R(11,99),y=R(3,99);return two(Math.max(x,y),'−','odjąć',Math.min(x,y),Math.abs(x-y))},
  ()=>{const[x,y]=factors();return two(x,'·','razy',y,x*y)},
  ()=>{const[x,y]=factors();return two(x*y,':','podzielić przez',y,x)},
  ()=>[()=>pow(R(2,20),2),()=>pow(R(2,10),3),()=>pow(2,R(4,10))][R(0,2)](),
  ()=>Math.random()<.7?root(R(2,20),2):root(R(2,10),3)
];
const $=i=>document.getElementById(i),form=$('licz-f'),box=$('licz-a'),out=$('licz-w'),btn=$('licz-b');
let cur,state='pytanie',recent=[];
function next(){
  let q;do q=GEN[R(0,GEN.length-1)]();while(recent.includes(q.q));
  recent=[...recent.slice(-9),q.q];cur=q;state='pytanie';
  $('licz-q').innerHTML=q.q;box.setAttribute('aria-label','Ile to jest: '+q.say);
  box.value='';box.className='';out.textContent='';out.className='';btn.textContent='Sprawdź';
}
form.addEventListener('submit',e=>{
  e.preventDefault();
  if(state==='dobrze')return;
  if(state==='zle'){next();return}
  const v=box.value.replace(/\s/g,'');
  if(!v)return;
  if(!/^[-−]?\d+$/.test(v)){out.textContent='Wpisz liczbę.';return}
  if(Number(v.replace('−','-'))===cur.a){state='dobrze';out.textContent='Dobrze';setTimeout(next,700)}
  else{state='zle';out.textContent=`Źle, wynik to ${cur.a}`;out.className=box.className='zle';btn.textContent='Dalej'}
});
// Po odpowiedzi pole zostaje aktywne (klawiatura telefonu się nie chowa), ale nie przyjmuje znaków.
box.addEventListener('beforeinput',e=>{if(state!=='pytanie'&&e.inputType!=='insertLineBreak')e.preventDefault()});
btn.addEventListener('mousedown',e=>e.preventDefault());
$('t-liczenie')?.addEventListener('click',e=>{if(e.detail&&matchMedia('(pointer:fine)').matches)box.focus()});
next();
}
