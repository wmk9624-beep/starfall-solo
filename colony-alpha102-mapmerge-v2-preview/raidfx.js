// Alpha 10.2 Raid: base-raid settlement cards, "while I was away" summary and hit-effect mode. Presentation only.
// Stored beside the game state in the save wrapper ({state, wall, story, raid}); never inside state, so SCHEMA stays 7.
(function(root){'use strict';
const MAX_QUEUE=4,MAX_NAMES=6,AWAY_MIN=60,RESULTS=['守住','抵住（平手）','失守'];
const int=(v,max)=>Number.isInteger(v)&&v>=0&&v<=max?v:0;
const str=(v,n=24)=>typeof v==='string'?v.slice(0,n):'';
function fresh(){return {v:1,q:[],away:null};}
function cleanCard(c){if(!c||typeof c!=='object')return null;const merged=int(c.merged,1e6);const card={id:str(c.id,40),t:int(c.t,1e12),result:RESULTS.includes(c.result)?c.result:'守住',attack:int(c.attack,99),defense:int(c.defense,400),food:int(c.food,1e6),alloy:int(c.alloy,1e6),scratch:int(c.scratch,1e6),wallHp:int(c.wallHp,3),dead:Array.isArray(c.dead)?c.dead.filter(x=>typeof x==='string'&&x).slice(0,MAX_NAMES).map(x=>x.slice(0,20)):[]};if(!card.id)return null;if(merged>=2){card.merged=merged;card.counts={held:int(c.counts?.held,1e6),tie:int(c.counts?.tie,1e6),lost:int(c.counts?.lost,1e6)};card.from=int(c.from,1e12);card.extraDead=int(c.extraDead,1e6);}return card;}
function cleanAway(a){if(!a||typeof a!=='object')return null;const out={secs:int(a.secs,86400),from:int(a.from,1e12),to:int(a.to,1e12),raids:int(a.raids,99),lost:int(a.lost,99),held:int(a.held,99),warning:a.warning===true,returns:int(a.returns,99),food:[int(a.food?.[0],1e9),int(a.food?.[1],1e9)],alloy:[int(a.alloy?.[0],1e9),int(a.alloy?.[1],1e9)],dead:Array.isArray(a.dead)?a.dead.filter(x=>typeof x==='string'&&x).slice(0,MAX_NAMES).map(x=>x.slice(0,20)):[],scratch:int(a.scratch,99)};return out.secs?out:null;}
function sanitize(o){const s=fresh();if(!o||typeof o!=='object')return s;if(Array.isArray(o.q))s.q=compact(o.q.map(cleanCard).filter(Boolean));s.away=cleanAway(o.away);return s;}
// Settlement data comes from the core history entry (Alpha 10.2 adds structured fields); old entries fall back to text.
function isBase(e){return e&&e.type==='raid'&&(e.context==='基地'||e.context===undefined&&/^基地/.test(String(e.text||'')));}
function fromHistory(e){const text=String(e.text||'');const m=/防禦(\d+)\/(\d+)/.exec(text)||[];const res=RESULTS.includes(e.result)?e.result:RESULTS.find(r=>text.startsWith('基地'+r))||'守住';const lossM=/損失(\d+)糧、(\d+)合金/.exec(text)||[];const deadName=typeof e.dead==='string'?e.dead:(/｜([^｜]+) 永久陣亡/.exec(text)||[])[1];
 return cleanCard({id:String(e.settlement||e.id),t:e.time,result:res,attack:Number.isInteger(e.attack)?e.attack:Number(m[2])||3,defense:Number.isInteger(e.defense)?e.defense:Number(m[1])||0,food:Number.isInteger(e.food)?e.food:Number(lossM[1])||0,alloy:Number.isInteger(e.alloy)?e.alloy:Number(lossM[2])||0,scratch:e.scratch?1:0,wallHp:Number.isInteger(e.wallHp)?e.wallHp:0,dead:deadName?[deadName]:[]});}
function freshEntries(prev,next){const seen=new Set((prev&&prev.history||[]).map(e=>e.id));return (next&&next.history||[]).filter(e=>!seen.has(e.id));}
function merge(a,b){const counts={held:0,tie:0,lost:0};const add=c=>{if(c.merged){counts.held+=c.counts.held;counts.tie+=c.counts.tie;counts.lost+=c.counts.lost;}else counts[c.result==='失守'?'lost':c.result==='守住'?'held':'tie']++;};add(a);add(b);
 const dead=[...a.dead,...b.dead];const extra=(a.extraDead||0)+(b.extraDead||0)+Math.max(0,dead.length-MAX_NAMES);
 return {id:'merged-'+b.id,t:b.t,from:a.merged?a.from:a.t,merged:(a.merged||1)+(b.merged||1),counts,result:counts.lost?'失守':counts.tie?'抵住（平手）':'守住',attack:Math.max(a.attack,b.attack),defense:b.defense,food:a.food+b.food,alloy:a.alloy+b.alloy,scratch:a.scratch+b.scratch,wallHp:b.wallHp,dead:dead.slice(0,MAX_NAMES),extraDead:extra};}
// Queue never grows past MAX_QUEUE: the two oldest unconfirmed cards are folded into one merged card.
function compact(q){const out=q.slice();while(out.length>MAX_QUEUE){const m=merge(out[0],out[1]);out.splice(0,2,m);}return out;}
function update(fx,prev,next,opt={}){const st=sanitize(fx);if(!next||!prev)return st;const added=freshEntries(prev,next);
 const have=new Set(st.q.map(c=>c.id));const cards=added.filter(isBase).map(fromHistory).filter(c=>c&&!have.has(c.id));if(cards.length)st.q=compact(st.q.concat(cards));
 if(Number.isFinite(opt.away)&&opt.away>=AWAY_MIN){const died=(next.crew||[]).filter(p=>!p.alive&&(prev.crew||[]).some(q=>q.id===p.id&&q.alive)).map(p=>String(p.name||''));const raids=added.filter(isBase).map(fromHistory).filter(Boolean);
  const sum={secs:Math.floor(opt.away),from:prev.time,to:next.time,raids:raids.length,lost:raids.filter(c=>c.result==='失守').length,held:raids.filter(c=>c.result!=='失守').length,warning:!!next.baseRaid,returns:added.filter(e=>e.type==='return'&&/^返營/.test(String(e.text||''))).length,food:[prev.food,next.food],alloy:[prev.alloy,next.alloy],dead:died,scratch:raids.reduce((n,c)=>n+c.scratch,0)};
  if(sum.raids||sum.dead.length||sum.warning||sum.returns||sum.food[0]!==sum.food[1]||sum.alloy[0]!==sum.alloy[1]){const old=st.away;st.away=cleanAway(old?{...sum,secs:old.secs+sum.secs,from:old.from,raids:old.raids+sum.raids,lost:old.lost+sum.lost,held:old.held+sum.held,returns:old.returns+sum.returns,food:[old.food[0],sum.food[1]],alloy:[old.alloy[0],sum.alloy[1]],dead:[...old.dead,...sum.dead],scratch:old.scratch+sum.scratch}:sum);}}
 return st;}
function ack(fx,all=false){const st=sanitize(fx);st.q=all?[]:st.q.slice(1);return st;}
function ackAway(fx){const st=sanitize(fx);st.away=null;return st;}
// Audio/visual cues between two committed states.
function cues(prev,next){const out=[];if(!prev||!next)return out;const a=prev.baseRaid,b=next.baseRaid;if(b&&b.phase==='warning'&&(!a||a.id!==b.id))out.push('warning');if(b&&b.phase==='battle'&&(!a||a.id!==b.id||a.phase!=='battle'))out.push('battle');const cards=freshEntries(prev,next).filter(isBase).map(fromHistory).filter(Boolean);if(cards.some(c=>c.result==='失守'))out.push('lost');else if(cards.length)out.push('held');return out;}
// 'motion' = shake + red flash; 'static' = still red frame only (reduced motion from system or in-game setting).
function fxMode(motionEnabled,systemReduced){return motionEnabled&&!systemReduced?'motion':'static';}
const api={MAX_QUEUE,AWAY_MIN,fresh,sanitize,update,ack,ackAway,cues,fxMode,isBase,fromHistory};
if(typeof module==='object'&&module.exports)module.exports=api;else root.StarfallRaid=api;
})(typeof window!=='undefined'?window:globalThis);
