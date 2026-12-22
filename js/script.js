const $=s=>document.querySelector(s),esc=s=>String(s).replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
const num=n=>Number(n).toLocaleString('pt-PT'),day=d=>new Date(d).toDateString(),KEY='diario-cafe';
let items=[],tab='painel',db=null,base='',draft,step,msg='';
const h=new Date().getHours();$('#ola').textContent=h<6?'Boa noite':h<12?'Bom dia':h<20?'Boa tarde':'Boa noite';

(async()=>{
 try{
  const [d,u]=await Promise.all([claude.use('db'),claude.use('user')]);
  const id=u&&await u.id();
  if(d&&id){db=d;base='data/users/'+id;
   db.collection(base).onSnapshot(s=>{items=s.docs.map(x=>({...x.data(),id:x.id}));ready()},()=>{$('#view').textContent='Não foi possível carregar o diário. Volta a abrir a página.'});
   return}
 }catch(e){}
 try{items=JSON.parse(localStorage.getItem(KEY))||[]}catch(e){}
 ready();
})();
function ready(){$('#add').disabled=false;render()}
function local(){try{localStorage.setItem(KEY,JSON.stringify(items))}catch(e){msg='Este navegador não permite guardar. Os registos perdem-se ao fechar.'}}
async function put(o){
 if(db)await db.doc(base+'/'+o.id).set(o);else{items=items.filter(x=>x.id!==o.id).concat(o);local();render()}
}
async function remove(id){
 try{if(db)await db.doc(base+'/'+id).delete();else{items=items.filter(x=>x.id!==id);local();render()}}
 catch(e){msg='Não foi possível apagar. Tenta de novo.';render()}
}
function brews(){
  return items.filter(x=>x.tipo==='extracao').sort((a,b)=>b.data-a.data);
}

function row(b,full){
 return `<div class="row"><div><b>${esc(b.cafe)}</b><small>${b.dose} · ${num(b.gramas)} g → ${num(b.liquido)} g (1:${num((b.liquido/b.gramas).toFixed(1))})</small>${full?`<button class="del" data-del="${esc(b.id)}">Apagar</button>`:''}</div><div class="st">★ ${+b.estrelas}<small>${new Date(b.data).toLocaleDateString('pt-PT',{day:'numeric',month:'short'})}</small></div></div>`;
}
function render(){
 document.querySelectorAll('[data-tab]').forEach(b=>b.classList.toggle('on',b.dataset.tab===tab));
 const all=brews(),days=new Set(all.map(b=>day(b.data)));
 const ago=n=>{const d=new Date();d.setDate(d.getDate()-n);return d};
 let n=0,i=days.has(day(ago(0)))?0:1;while(days.has(day(ago(i)))){n++;i++}
 let out=msg?`<div class="card" role="alert">${msg}</div>`:'';
 if(tab==='painel'){
  const week=[6,5,4,3,2,1,0].map(k=>{const d=ago(k);return `<div class="${k?'':'hoje'}">${d.toLocaleDateString('pt-PT',{weekday:'short'}).slice(0,3)}<b>${days.has(day(d))?'✓':''}</b>${d.getDate()}</div>`}).join('');
  out+=`<section class="card"><h2>Sequência de extrações</h2><div class="big">🔥 ${n} ${n===1?'dia':'dias'}</div><p>${days.has(day(ago(0)))?'A tua sequência está garantida. Até amanhã!':n?'Tira um café hoje para manteres a sequência.':'Regista um café para começares.'}</p><div class="week">${week}</div></section>
  <section class="card"><h2>Extrações recentes</h2>${all.slice(0,3).map(b=>row(b)).join('')||'<p>Ainda não há extrações. Toca em “Adicionar extração”.</p>'}</section>`;
 }else out+=`<section class="card"><h2>O teu diário (${all.length})</h2>${all.map(b=>row(b,true)).join('')||'<p>O diário está vazio.</p>'}</section>`;
 if(tab==='diario')out+='<button class="opt" data-export>Exportar diário</button><button class="opt" data-import>Importar diário</button>';
 $('#view').innerHTML=out;
}

function exportar(){
  const url=URL.createObjectURL(new Blob([JSON.stringify(items,null,2)],{type:'application/json'}));
  const a=document.createElement('a');
  a.href=url;
  a.download='diario-cafe-'+new Date().toISOString().slice(0,10)+'.json';
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(()=>URL.revokeObjectURL(url),1000);
}

// Só aceita registos com o formato esperado
function valido(x){
  if(!x||typeof x.id!=='string'||!/^[ce]\d+$/.test(x.id))return false;
  if(x.tipo==='cafe')return typeof x.nome==='string';
  return x.tipo==='extracao'&&typeof x.cafe==='string'&&['Simples','Duplo'].includes(x.dose)
    &&x.gramas>0&&x.liquido>0&&[1,2,3,4,5].includes(x.estrelas)&&Number.isFinite(x.data);
}

function importar(){
  const input=document.createElement('input');
  input.type='file';
  input.accept='.json,application/json';
  input.onchange=async()=>{
    try{
      const dados=JSON.parse(await input.files[0].text());
      if(!Array.isArray(dados)||!dados.every(valido))throw new Error('formato');
      for(const registo of dados)await put(registo);
      msg='Diário importado.';
    }catch(e){
      msg='Não foi possível importar. Escolhe um ficheiro exportado por esta app.';
    }
    render();
  };
  input.click();
}

const titles=['Que café?','Guardar este café?','Quantos gramas de café?','Simples ou duplo?','Quantos gramas de líquido?','Avalia a extração','Guardar no diário?'];
const saved=()=>items.filter(x=>x.tipo==='cafe');
const known=()=>saved().some(c=>c.nome.toLowerCase()===draft.cafe.toLowerCase());
function go(n){step=n;draw()}
function close(){$('#sheet').hidden=true}
function opts(list){return list.map(([v,t])=>`<button class="opt" data-v="${esc(v)}">${esc(t)}</button>`).join('')}
function field(v,type){return `<input id="in" aria-label="${titles[step]}" type="text" ${type?'inputmode="decimal"':'maxlength="60" placeholder="Nome do café"'} value="${esc(v||'')}"><button class="go" data-next>Continuar</button>`}
function draw(){
 const d=draft;
 const body=[
  ()=>field(d.cafe)+(saved().length?'<h2 style="margin-top:24px">Cafés guardados</h2>'+opts(saved().map(c=>[c.nome,c.nome])):''),
  ()=>opts([['sim','Sim, guardar'],['nao','Não']]),
  ()=>field(d.gramas,1),
  ()=>opts([['Simples','Simples'],['Duplo','Duplo']]),
  ()=>field(d.liquido,1)+`<p style="margin-top:12px">Com rácio 1:2 seriam ${num(d.gramas*2)} g.</p>`,
  ()=>'<div class="stars">'+[1,2,3,4,5].map(i=>`<button data-v="${i}" aria-label="${i} estrelas" class="${i<=d.estrelas?'on':''}">★</button>`).join('')+'</div>',
  ()=>`<div class="card">${row({...d,data:Date.now()})}</div><button class="go" data-save>Guardar no diário</button><p id="err" role="alert" style="margin-top:10px"></p>`
 ][step]();
 $('#step').innerHTML=`<div class="nav">${step?'<button data-back>Voltar</button>':'<span></span>'}<button data-close>Cancelar</button></div><div class="bar"><i style="width:${(step+1)/7*100}%"></i></div><h1>${titles[step]}</h1>${body}`;
 $('#sheet').scrollTop=0;
}
function next(){
 const v=$('#in').value.trim();
 if(step===0){if(!v)return $('#in').focus();draft.cafe=v;return go(known()?2:1)}
 const n=parseFloat(v.replace(',','.'));
 if(!(n>0&&n<1000))return $('#in').focus();
 draft[step===2?'gramas':'liquido']=n;go(step+1);
}
document.addEventListener('keydown',e=>{if(e.key==='Enter'&&e.target.id==='in')next();if(e.key==='Escape')close()});
document.addEventListener('click',async e=>{
 const b=e.target.closest('button');if(!b||b.disabled)return;const s=b.dataset;
 if(s.tab){tab=s.tab;render()}
 else if('export'in s)exportar();
 else if('import'in s)importar();
 else if(b.id==='add'){draft={};msg='';$('#sheet').hidden=false;go(0)}
 else if(s.del){if(b.textContent==='Apagar')b.textContent='Toca outra vez para apagar';else remove(s.del)}
 else if('close'in s)close();
 else if('back'in s)go(step===2&&known()&&!draft.novo?0:step-1);
 else if('next'in s)next();
 else if('save'in s){
  b.disabled=true;
  try{
   const t=Date.now();
   if(draft.novo&&!known())await put({id:'c'+t,tipo:'cafe',nome:draft.cafe});
   const {novo,...rest}=draft;
   await put({...rest,id:'e'+t,tipo:'extracao',data:t});
   close();tab='diario';render();
  }catch(err){b.disabled=false;$('#err').textContent='Não foi possível guardar. Tenta de novo.'}
 }
 else if(s.v){
  if(step===0){draft.cafe=s.v;draft.novo=false;go(2)}
  else if(step===1){draft.novo=s.v==='sim';go(2)}
  else if(step===3){draft.dose=s.v;go(4)}
  else if(step===5){draft.estrelas=+s.v;draw();setTimeout(()=>{if(step===5)go(6)},300)}
 }
});