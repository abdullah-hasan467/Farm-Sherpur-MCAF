import {MODS} from '../shared/modules';
export const iso=d=>d.toISOString().slice(0,10);
export const today=()=>iso(new Date());
export const addDays=(d,n)=>{const x=new Date(d);x.setDate(x.getDate()+n);return iso(x)};
export const diff=(a,b)=>Math.round((new Date(b)-new Date(a))/864e5);
export const num=v=>parseFloat(v)||0;
export const mdiff=(a,b)=>{a=new Date(a);b=new Date(b);let m=(b.getFullYear()-a.getFullYear())*12+b.getMonth()-a.getMonth();if(b.getDate()<a.getDate())m--;return Math.max(m,0)};
const by=(a,k)=>{const o={};(a||[]).forEach(r=>(o[r[k]]=o[r[k]]||[]).push(r));return o};
const sum=(a,f)=>(a||[]).reduce((s,r)=>s+num(f(r)),0);
const vstat=r=>!r.next?'':r.next<today()?'Overdue':r.next<=addDays(today(),7)?'Due Soon':'Up To Date';
const pstat=(t,p)=>p>=t&&t>0?'Paid':p>0?'Partial':'Due';
export const buildCtx=T=>({T,D:{},an:Object.fromEntries((T.animals||[]).map(a=>[a.id,a])),vacc:by(T.vaccination,'animalId'),milk:by(T.milk,'animalId'),cons:by(T.feedCons,'feed')});
const ageOf=(dob)=>{const m=dob?mdiff(dob,today()):'';return{ageM:m,ageY:m===''?'':Math.floor(m/12)}};
const animalExtra=(r,c)=>{const id=r.id||r.tag,v=((c.vacc||{})[id]||[]).concat(r.tag&&r.tag!==id?((c.vacc||{})[r.tag]||[]):[]).map(vstat),ml=((c.milk||{})[id]||[]).length||((c.milk||{})[r.tag]||[]).length;return{...ageOf(r.dob),vacc:v.includes('Overdue')?'Overdue':v.includes('Due Soon')?'Due Soon':'Up To Date',prod:ml?'Producing':'Not Producing'}};
export const DERIVE={
animals:(r,c)=>{const m=r.dob?mdiff(r.dob,today()):'';const v=(c.vacc[r.id]||[]).map(vstat);return{...r,ageM:m,ageY:m===''?'':Math.floor(m/12),vacc:v.includes('Overdue')?'Overdue':v.includes('Due Soon')?'Due Soon':'Up To Date',prod:(c.milk[r.id]||[]).length?'Producing':'Not Producing'}},
goats:(r,c)=>{const e=r.mating?addDays(r.mating,150):'';const g=r.wwt&&r.bwt&&r.actual&&r.wean&&diff(r.actual,r.wean)>0?((num(r.wwt)-num(r.bwt))/diff(r.actual,r.wean)).toFixed(3):'';return{...r,...animalExtra(r,c),expected:e,pdays:r.mating?diff(r.mating,r.actual||today()):'',remain:e?(r.actual?'Delivered':Math.max(diff(today(),e),0)):'',growth:g}},
cattle:(r,c)=>{const id=r.id||r.tag,ms=((c.milk||{})[id]||(c.milk||{})[r.tag]||[]).map(x=>num(x.am)+num(x.pm));return{...r,...animalExtra(r,c),avgMilk:ms.length?(ms.reduce((a,b)=>a+b,0)/ms.length).toFixed(2):''}},
breeding:r=>({...r,pdays:r.date?diff(r.date,r.actual||today()):'',remain:r.expected?(r.actual?'Delivered':Math.max(diff(today(),r.expected),0)):''}),
vaccination:r=>({...r,status:vstat(r)}),
milk:r=>{const t=num(r.am)+num(r.pm);return{...r,total:t,rev:t*num(r.price)}},
feedInv:(r,c)=>{const used=sum(c.cons[r.name],x=>x.qty);const st=num(r.open)+num(r.bought)-num(r.consumed)-used;return{...r,stock:st,value:st*num(r.ucost),status:st<=0?'Reorder Now':st<=num(r.reorder)?'Low Stock':'Stock OK'}},
feedCons:r=>({...r,cost:num(r.qty)*num(r.ucost)}),
sales:r=>{const t=num(r.qty)*num(r.price);return{...r,total:t,due:t-num(r.paid),status:pstat(t,num(r.paid))}},
purchases:r=>({...r,total:num(r.qty)*num(r.ucost)}),
expenses:r=>({...r,total:num(r.qty)*num(r.ucost)}),
suppliers:(r,c)=>{const p=(c.D.purchases||[]).filter(x=>x.supplier===r.name),e=(c.D.expenses||[]).filter(x=>x.supplier===r.name);const tp=sum(p,x=>x.total)+sum(e,x=>x.total),pd=sum(p.filter(x=>x.status==='Paid'),x=>x.total)+sum(e.filter(x=>x.status==='Paid'),x=>x.total);return{...r,tp,paid:pd,bal:tp-pd}}};
export function derive(T,c){for(const m of MODS)c.D[m.k]=(T[m.k]||[]).map(r=>DERIVE[m.k]?DERIVE[m.k](r,c):r);return c.D}
export function finance(D,from,to){
 const inR=d=>d&&(!from||d>=from)&&(!to||d<=to);
 const f=(a,k,v,p=()=>1)=>(a||[]).filter(r=>inR(r[k])&&p(r)).reduce((s,r)=>s+num(r[v]),0);
 const paid=r=>r.status==='Paid';
 const inv=f(D.investments,'date','amount'),milk=f(D.milk,'date','rev'),sales=f(D.sales,'date','total'),salesPaid=f(D.sales,'date','paid');
 const exp=f(D.expenses,'date','total'),pur=f(D.purchases,'date','total'),daily=f(D.daily,'date','amount');
 const revenue=milk+sales,expenses=exp+pur+daily;
 const cashIn=inv+milk+salesPaid,cashOut=daily+f(D.expenses,'date','total',paid)+f(D.purchases,'date','total',paid);
 return{inv,milk,sales,revenue,expenses,profit:revenue-expenses,margin:revenue?(revenue-expenses)/revenue:0,cashIn,cashOut,net:cashIn-cashOut,
  receivables:sum(D.sales,r=>r.due),payables:sum((D.purchases||[]).filter(r=>!paid(r)),r=>r.total)+sum((D.expenses||[]).filter(r=>!paid(r)),r=>r.total)}}
export const monthly=(D,y)=>Array.from({length:12},(_,i)=>{const m=String(i+1).padStart(2,'0'),from=`${y}-${m}-01`,to=`${y}-${m}-31`,x=finance(D,from,to);const milk=(D.milk||[]).filter(r=>r.date>=from&&r.date<=to).reduce((s,r)=>s+num(r.total),0);return{m:['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'][i],Revenue:x.revenue,Expenses:x.expenses,Profit:x.profit,Milk:milk}});
export function range(p,a,b){const t=new Date(),y=t.getFullYear(),m=t.getMonth(),s=today();
 if(p==='Today')return[s,s];if(p==='This Week'){const d=new Date(t);d.setDate(t.getDate()-t.getDay());return[iso(d),s]}
 if(p==='This Month')return[iso(new Date(Date.UTC(y,m,1))),iso(new Date(Date.UTC(y,m+1,0)))];
 if(p==='Last Month')return[iso(new Date(Date.UTC(y,m-1,1))),iso(new Date(Date.UTC(y,m,0)))];
 if(p==='This Year')return[`${y}-01-01`,`${y}-12-31`];if(p==='Custom')return[a,b];return['','']}

// Every animal on the farm. Cattle Management and Goat Management are the places where animals are entered; every record
// there appears automatically in Animal Management (read-only). Older Animal Register rows are still listed (matched by tag).
// Rows that come from Goat / Cattle Management carry _from + _rid so the source record can be opened / deleted.
export function allAnimals(D){const gp={},gk={},A=[];
 const key=(x)=>[x.tag,x.id].filter(Boolean);
 for(const g of D.goats||[])for(const k of key(g)){gp[k]=g;gk[k]='goats'}for(const c of D.cattle||[])for(const k of key(c)){gp[k]=c;gk[k]='cattle'}
 const SRC={goats:'Goat Management',cattle:'Cattle Management'},blank=v=>v===''||v==null;
 const merge=(a,x,k)=>{const o={...a,_src:'Register + '+SRC[k]};if(!(a.photos||[]).length&&(x.photos||[]).length){o.photos=x.photos;o.pub=a.pub||x.pub}
  for(const[f,v]of[['breed',x.breed],['gender',x.gender],['weight',x.weight],['color',x.color],['breeding',x.breeding||x.status],['health',x.health]])if(blank(o[f])&&!blank(v))o[f]=v;return o};
 for(const a of D.animals||[]){const k=gp[a.tag]?a.tag:gp[a.id]?a.id:null;A.push(k?merge(a,gp[k],gk[k]):{...a,_src:'Animal Register'})}
 const seen=new Set(A.flatMap(a=>[a.id,a.tag]).filter(Boolean));
 const from=(r,k,dt)=>{const id=r.id||r.tag;if(!id||seen.has(id)||(r.tag&&seen.has(r.tag)))return;seen.add(id);r.tag&&seen.add(r.tag);
  const {doe,buck,...rest}=r;A.push({...rest,id,tag:r.tag||id,type:r.type||dt,breed:r.breed||'',gender:r.gender||'',breeding:r.breeding||r.status||'',health:r.health||'',weight:r.weight??'',notes:r.notes||r.note||'',photos:r.photos||[],_from:k,_rid:r.rid,_src:SRC[k]})};
 for(const g of D.goats||[])from(g,'goats','Goat');for(const c of D.cattle||[])from(c,'cattle','Cow');
 return A}
