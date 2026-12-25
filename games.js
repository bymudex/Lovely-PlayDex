'use strict';
const MORE=(()=>{
document.head.append(Object.assign(document.createElement('style'),{textContent:`.g{display:flex;flex-direction:column;gap:12px;text-align:center}.g button{background:var(--card2,#36245f);color:var(--ink);border-radius:12px;padding:10px;font-weight:700}.g button:disabled{opacity:.6}.g .row{display:flex;gap:8px}.g .row>*{flex:1;min-width:0}.g .gcards{display:grid;grid-template-columns:1fr 1fr;gap:8px}.g .pic svg,.g .pic img{display:block;width:96px;height:96px;margin:auto;object-fit:cover;border-radius:12px}.g .face{font-size:4.2rem;line-height:96px}.g .pic{background:var(--card);border-radius:16px;padding:10px}.g .pic small{display:block;font-size:1rem}.g .green{background:#1fa36b}.g .red{background:#d63a55}.g .sn{display:grid;grid-template-columns:repeat(10,1fr);gap:2px;direction:ltr;font-size:.6rem}.g .sn i{aspect-ratio:1;background:var(--card);font-style:normal;overflow:hidden;line-height:1.3}.g .dt{display:grid;grid-template-columns:repeat(4,14px 1fr) 14px;grid-template-rows:repeat(4,14px 56px) 14px;direction:ltr}.g .dt button{padding:0;border-radius:4px;min-width:0}.g .dt b{display:grid;place-items:center}`}));
const C=['#ff5d8f','#6cbaff','#41e0b6','#ffcb52'],rnd=n=>Math.random()*n|0;
const h=(t,cls,x)=>{const e=document.createElement(t);if(cls)e.className=cls;if(x!==undefined)e.textContent=x;return e};
const row=(...k)=>{const d=h('div','row');d.append(...k);return d};
const btn=(c,x,a,off,cls)=>{const b=h('button',cls,x);b.type='button';b.disabled=!!off||c.seat<0;b.onclick=()=>c.send(a);return b};
const next=(act,t)=>act[(act.indexOf(t)+1)%act.length];
const scores=(c,v,turn)=>row(...c.names.map((n,i)=>{if(n===null)return '';const e=h('span','pill',(turn===i?'◀ ':'')+n+': '+v[i]);e.style.color=C[i];return e}));
const make=(o,draw)=>({players:4,online:true,color:'var(--mint)',icon:'<svg viewBox="0 0 34 34"><rect x="5" y="5" width="24" height="24" rx="6"/><path d="M12 17h10M17 12v10"/></svg>',...o,view(el,s,c){
  const key=JSON.stringify([o.id,s,c.seat,c.names,c.gone]);
  let g=el.querySelector('.g');
  if(g&&g.dataset.k===key)return;
  g=h('div','g');g.dataset.k=key;
  if(s.win!=null)g.append(h('h2','','الفائز: '+c.names[s.win]),btn(c,'دور جديد',{again:true}));
  draw(g,s,c);
  // صاحب الغرفة (كرسي 0) يقدر يعدّي دور اللي فصل
  if(o.skippable&&c.seat===0&&s.win==null&&!s.end&&!s.claim&&c.gone?.[s.turn])g.append(btn(c,'تخطي دور '+c.names[s.turn]+' (غير متصل)',{skip:true}));
  el.replaceChildren(g);
}});

/* مين يعرف التاني أكتر */
const Q=[['أكلته المفضلة؟','محشي','بيتزا','كشري'],['يحب يخرج فين؟','البحر','كافيه','البيت'],['لما يزعل بيعمل إيه؟','يسكت','يتكلم','ينام'],['مشروبه المفضل؟','قهوة','شاي','عصير'],['أحلى هدية بالنسبة له؟','ورد','شوكولاتة','مفاجأة'],['فصله المفضل؟','الصيف','الشتا','الربيع'],['يفضّل يتفرج على إيه؟','كوميدي','رعب','رومانسي'],['بيصحى إزاي؟','من أول منبه','بعد كام منبه','لما حد يصحيه'],['لو كسب فلوس هيعمل إيه؟','يسافر','يحوّش','يشتري'],['أكتر حاجة تضايقه؟','التأخير','التطنيش','الدوشة']];
const know=make({id:'know',name:'مين يعرف التاني أكتر',players:2,desc:'خمّن إجابة صاحبك',color:'var(--coral)',rules:'واحد يجاوب عن نفسه والتاني يخمّن إجابته. لو طابقت ياخد المخمّن نقطة، والأدوار بتتبدل.',
  init:()=>({i:rnd(Q.length),sub:0,ans:[null,null],score:[0,0],win:null}),
  move(s,p,a){
    const done=s.ans.every(v=>v!==null);
    if(a.next)return done?{...s,i:(s.i+1)%Q.length,sub:1-s.sub,ans:[null,null]}:null;
    if(![1,2,3].includes(a.v)||s.ans[p]!==null)return null;
    const ans=s.ans.slice(),score=s.score.slice();ans[p]=a.v;
    if(ans.every(v=>v!==null)&&ans[0]===ans[1])score[1-s.sub]++;
    return{...s,ans,score};
  }},(g,s,c)=>{
  const q=Q[s.i],done=s.ans.every(v=>v!==null);
  g.append(scores(c,s.score),h('h3','',q[0]),h('p','',c.seat===s.sub?'جاوب عن نفسك':'خمّن إجابة '+c.names[s.sub]));
  if(done)g.append(h('p','','إجابة '+c.names[s.sub]+': '+q[s.ans[s.sub]]),h('p','','التخمين: '+q[s.ans[1-s.sub]]),btn(c,'السؤال اللي بعده',{next:true}));
  else for(let v=1;v<4;v++)g.append(btn(c,q[v]+(s.ans[c.seat]===v?' ✓':''),{v},s.ans[c.seat]!=null));
});

/* حجر ورقة مقص */
const R=['✊ حجر','✋ ورقة','✌️ مقص'];
const rps=make({id:'rps',name:'حجر ورقة مقص',players:2,desc:'اختار من غير ما التاني يشوف',rules:'كل واحد يختار، والاختيارات بتظهر لما الاتنين يخلصوا.',
  init:()=>({pick:[null,null],last:null,score:[0,0],win:null}),
  move(s,p,a){
    if(![0,1,2].includes(a.v)||s.pick[p]!==null)return null;
    const pick=s.pick.slice(),score=s.score.slice();pick[p]=a.v;
    if(pick.includes(null))return{...s,pick};
    const d=(pick[0]-pick[1]+3)%3;if(d)score[d===1?0:1]++;
    return{...s,pick:[null,null],last:pick,score};
  }},(g,s,c)=>{
  g.append(scores(c,s.score));
  if(s.last)g.append(h('p','',c.names[0]+': '+R[s.last[0]]+' | '+c.names[1]+': '+R[s.last[1]]));
  g.append(row(...R.map((x,v)=>btn(c,x,{v},s.pick[c.seat]!=null))));
  if(s.pick[c.seat]!=null)g.append(h('p','','اخترت '+R[s.pick[c.seat]]+'، مستنيين التاني'));
});

/* السلم والتعبان */
const J={4:25,13:46,33:49,42:63,50:69,62:81,74:92,27:5,40:3,54:31,66:45,89:53,99:41};
const snakes=make({id:'snakes',skippable:true,name:'السلم والتعبان',desc:'ارمي النرد ووصل للـ100',color:'var(--sun)',rules:'السلم يطلّعك والتعبان ينزّلك. لازم توصل 100 بالظبط.',
  init:()=>({pos:[0,0,0,0],turn:0,die:null,win:null}),
  clearSeat(s,p){const pos=s.pos.slice();pos[p]=0;return{...s,pos,win:s.win===p?null:s.win}},
  sync:(s,act)=>act.includes(s.turn)?s:{...s,turn:act[0]??0},
  move(s,p,a,act){
    if(a.again)return s.win!==null?snakes.init():null;
    if(a.skip)return p===0&&s.turn!==0&&s.win===null?{...s,turn:next(act,s.turn)}:null;
    if(!a.roll||s.win!==null||p!==s.turn)return null;
    const die=1+rnd(6),pos=s.pos.slice(),to=pos[p]+die;
    if(to<=100)pos[p]=J[to]||to;
    return{...s,pos,die,win:pos[p]===100?p:null,turn:next(act,p)};
  }},(g,s,c)=>{
  const b=h('div','sn');
  for(let r=9;r>=0;r--)for(let k=0;k<10;k++){
    const n=r*10+(r%2?9-k:k)+1,cell=h('i','',n+(J[n]?(J[n]>n?'🪜':'🐍')+J[n]:''));
    s.pos.forEach((v,i)=>{if(v===n&&c.names[i]!==null){const d=h('span','','●');d.style.cssText='font-size:1.1rem;color:'+C[i];cell.append(d)}});
    b.append(cell);
  }
  g.append(scores(c,s.pos,s.turn),b);
  if(s.win===null)g.append(btn(c,(s.die?'آخر رمية '+s.die+' · ':'')+'ارمي النرد',{roll:true},c.seat!==s.turn));
});

/* النقط والمربعات */
const sides=(r,k)=>['h'+r+k,'h'+(r+1)+k,'v'+r+k,'v'+r+(k+1)];
const count=s=>[0,1,2,3].map(p=>s.box.filter(o=>o===p).length);
const dots=make({id:'dots',skippable:true,name:'النقط والمربعات',desc:'اقفل أكبر عدد مربعات',color:'var(--sky)',rules:'ارسم خط في دورك. لو قفلت مربع تاخده وتلعب تاني.',
  init:()=>({l:{},box:Array(16).fill(-1),turn:0,win:null,end:false}),
  clearSeat:(s,p)=>({...s,box:s.box.map(o=>o===p?-2:o),win:s.win===p?null:s.win}),
  sync:(s,act)=>act.includes(s.turn)?s:{...s,turn:act[0]??0},
  move(s,p,a,act){
    if(a.again)return s.end?dots.init():null;
    if(a.skip)return p===0&&s.turn!==0&&!s.end?{...s,turn:next(act,s.turn)}:null;
    if(s.end||p!==s.turn||!/^(h[0-4][0-3]|v[0-3][0-4])$/.test(a.l)||s.l[a.l]!==undefined)return null;
    const l={...s.l,[a.l]:p},box=s.box.slice();let got=false;
    box.forEach((o,i)=>{if(o===-1&&sides(i/4|0,i%4).every(x=>l[x]!==undefined)){box[i]=p;got=true}});
    const n={...s,l,box,turn:got?p:next(act,p)};
    if(!box.includes(-1)){const t=count(n),top=Math.max(...t),w=t.indexOf(top);n.end=true;n.win=t.lastIndexOf(top)===w?w:null}
    return n;
  }},(g,s,c)=>{
  const b=h('div','dt');
  for(let y=0;y<9;y++)for(let x=0;x<9;x++){
    const r=y>>1,k=x>>1;let e;
    if(y%2!==x%2){const id=(y%2?'v':'h')+r+k;e=btn(c,'',{l:id},s.l[id]!==undefined||c.seat!==s.turn);if(s.l[id]!==undefined){e.style.background=C[s.l[id]];e.style.opacity=1}}
    else if(y%2){const o=s.box[r*4+k];e=h('b','',o>=0?[...(c.names[o]||'')][0]:'');e.style.color=C[o]}
    else e=h('b','','•');
    b.append(e);
  }
  g.append(scores(c,count(s),s.turn),b);
  if(s.end&&s.win===null)g.append(h('h2','','تعادل'),btn(c,'دور جديد',{again:true}));
});

/* خمّن الصورة */
const D='🦁 أسد,🐘 فيل,🦒 زرافة,🐧 بطريق,🐪 جمل,🐬 دولفين,🐊 تمساح,🦉 بومة,🍕 بيتزا,🍔 برجر,🍉 بطيخ,🥭 مانجا,🍝 مكرونة,🍣 سوشي,🥙 شاورما,🍩 دونات,⚽ محمد صلاح,⚽ ميسي,⚽ رونالدو,⚽ نيمار,⚽ مبابي,⚽ أبو تريكة,⚽ بنزيما,⚽ هالاند'.split(',');
// لو عندك صور خاصة بيك: حطها في فولدر img واكتبها هنا، مثال: 'محمد صلاح':'img/salah.jpg'
const PHOTOS={};
// لاعيبة الكورة: قميص مرسوم [لون القميص، الرقم، لون الرقم]
const KITS={'محمد صلاح':['#c8102e',11,'#fff'],'ميسي':['#75aadb',10,'#10233f'],'رونالدو':['#8b0d22',7,'#f2d272'],'نيمار':['#ffdf00',10,'#0a6b3b'],'مبابي':['#1b2a6b',10,'#fff'],'أبو تريكة':['#d6001c',22,'#fff'],'بنزيما':['#f4f4f4',9,'#1b2a6b'],'هالاند':['#8ec9f0',9,'#10233f']};
function picture(pic,name,hide){
  if(hide)return h('div','face','❓');
  if(PHOTOS[name]){const i=h('img');i.src=PHOTOS[name];i.alt=name;return i}
  const k=KITS[name];
  if(!k)return h('div','face',pic);
  const d=h('div');
  d.innerHTML=`<svg viewBox="0 0 100 100" aria-hidden="true"><path d="M33 10 8 24l9 22 11-5v49h44V41l11 5 9-22-25-14c-4 12-30 12-34 0z" fill="${k[0]}" stroke="#fff6" stroke-width="2"/><text x="50" y="68" text-anchor="middle" font-size="30" font-weight="800" fill="${k[2]}">${k[1]}</text></svg>`;
  return d;
}
const deal=cards=>{let n;do n=rnd(D.length);while(cards.includes(n));return n};
const guess=make({id:'guess',skippable:true,name:'خمّن الصورة',desc:'شايف صورة غيرك ومش شايف صورتك',color:'var(--coral)',rules:'في دورك اسأل سؤال إجابته أه أو لأ، والباقي يرد بالكارت الأخضر أو الأحمر. لما تعرف صورتك اضغط «خمّنت» وقولها بصوتك أو في الشات. أول واحد يوصل 3 يكسب.',
  init:()=>{const cards=[];for(let i=0;i<4;i++)cards.push(deal(cards));return{cards,turn:0,votes:{},claim:false,score:[0,0,0,0],win:null}},
  clearSeat(s,p){const score=s.score.slice(),votes={...s.votes};score[p]=0;delete votes[p];return{...s,score,votes,win:s.win===p?null:s.win}},
  sync(s,act){
    if(!act.includes(s.turn))return{...s,turn:act[0]??0,votes:{},claim:false};
    const others=act.filter(p=>p!==s.turn);
    if(!s.claim||!others.length||!others.every(p=>p in s.votes))return s;
    const ok=others.filter(p=>s.votes[p]).length>others.length/2,score=s.score.slice(),cards=s.cards.slice();
    if(ok){score[s.turn]++;cards[s.turn]=deal(cards)}
    return{...s,score,cards,votes:{},claim:false,win:score[s.turn]>=3?s.turn:null,turn:next(act,s.turn)};
  },
  move(s,p,a,act){
    if(a.again)return s.win!==null?guess.init():null;
    if(s.win!==null)return null;
    if(a.skip)return p===0&&s.turn!==0&&!s.claim?{...s,votes:{},turn:next(act,s.turn)}:null;
    // حساب الأصوات اللي وصلت لو فيه لاعب فصل ومصوتش
    if(a.count){
      if(p!==0||!s.claim)return null;
      const voted=act.filter(v=>v!==s.turn&&v in s.votes);
      const n=voted.length?guess.sync(s,[s.turn,...voted].sort()):{...s,claim:false};
      return{...n,turn:next(act,s.turn)};
    }
    if(p!==s.turn)return typeof a.vote==='boolean'?guess.sync({...s,votes:{...s.votes,[p]:a.vote}},act):null;
    if(a.claim&&!s.claim)return{...s,claim:true,votes:{}};
    if(a.ask&&!s.claim)return{...s,votes:{}};
    if(a.pass&&!s.claim)return{...s,votes:{},turn:next(act,p)};
    return null;
  }},(g,s,c)=>{
  const mine=c.seat===s.turn;
  const cards=h('div','gcards');cards.append(...c.names.map((n,i)=>{
    if(n===null)return '';
    const hide=i===c.seat,[pic,...name]=D[s.cards[i]].split(' '),full=name.join(' '),e=h('div','pic');
    e.append(picture(pic,full,hide));
    e.append(h('small','',hide?'صورتك':full),h('small','',n+(i in s.votes?(s.votes[i]?' 🟩':' 🟥'):'')));return e;
  }));
  g.append(scores(c,s.score,s.turn),cards);
  if(s.win!==null)return;
  g.append(h('p','',s.claim?(mine?'قول تخمينك، ومستنيين الكروت':c.names[s.turn]+' بيخمّن، صح ولا غلط؟'):mine?'دورك، اسأل سؤال':'دور '+c.names[s.turn]));
  if(s.claim&&c.seat===0&&c.gone?.some((x,i)=>x&&i!==s.turn&&!(i in s.votes)))g.append(btn(c,'احسب من غير اللاعب غير المتصل',{count:true}));
  if(!mine)g.append(row(btn(c,'أه / صح',{vote:true},false,'green'),btn(c,'لأ / غلط',{vote:false},false,'red')));
  else if(!s.claim)g.append(row(btn(c,'سؤال تاني',{ask:true}),btn(c,'خلّص دوري',{pass:true}),btn(c,'خمّنت',{claim:true})));
});
return[know,rps,snakes,dots,guess];
})();
