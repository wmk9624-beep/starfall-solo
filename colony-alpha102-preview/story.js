// Alpha 10.2 Story-1: first-person journal and player name. Presentation only.
// Stored beside the game state in the save wrapper ({state, wall, story}); never inside state, so SCHEMA stays 7.
(function(root){'use strict';
const MAX_LOG=80,MAX_TEXT=140,MAX_NAME=12,PER_STEP=8,CYCLE=600,CRISIS_GAP=300,FLAGS=['resume','roll'];
const KINDS={open:'開場',crisis:'危機',choice:'決定',cycle:'夜',return:'返營',join:'入營',death:'陣亡',depart:'外拓',build:'痕跡',frag:'殘響碎片',echo:'未確認名單',raid:'遇襲'};
function cleanName(v){let x=String(v??'');try{x=x.normalize('NFKC');}catch(_){}x=x.replace(/<[^>]*>?/g,'').replace(/[<>&"'`\\\/=]/g,'').replace(/[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u2028-\u202e\u2060-\u2069\ufeff]/g,'').replace(/\s+/g,' ').trim();return Array.from(x).slice(0,MAX_NAME).join('').trim();}
function who(story){const n=cleanName(story&&story.name);return n||'我';}
const int=(v,max)=>Number.isInteger(v)&&v>=0&&v<=max?v:0;
function fresh(name){return {v:1,name:cleanName(name),log:[],c:{ret:0,frag:0,atk:0},f:[]};}
function sanitize(o){const s=fresh(o&&typeof o==='object'&&typeof o.name==='string'?o.name:'');if(!o||typeof o!=='object')return s;if(Array.isArray(o.log))s.log=o.log.filter(e=>e&&typeof e==='object'&&Number.isFinite(e.t)&&e.t>=0&&Object.hasOwn(KINDS,e.k)&&typeof e.x==='string'&&e.x.length).slice(-MAX_LOG).map(e=>({t:Math.floor(e.t),k:e.k,x:e.x.slice(0,MAX_TEXT)}));const c=o.c&&typeof o.c==='object'?o.c:{};s.c={ret:int(c.ret,1e9),frag:int(c.frag,1e9),atk:int(c.atk,99)};if(Array.isArray(o.f))s.f=FLAGS.filter(f=>o.f.includes(f));return s;}
const pick=(arr,key)=>{let h=0;for(const ch of String(key))h=(h*31+ch.codePointAt(0))>>>0;return arr[h%arr.length];};
const fill=(t,v)=>t.replace(/\{(\w+)\}/g,(_,k)=>String(v[k]??''));
const T={
open:['醒來時，嘴裡全是灰。遠燈號斷成幾截，躺在岩谷裡冒煙。','我點名。六個人站得起來，其餘的人沒有回應。','口糧二十份。先出去撿能用的東西，再活著回來。今天只有這一個計畫。'],
resume:'日誌從這一頁重新開始。之前的事，我只記得代價。',
depart:['我數了一次背包，又數了一次人。{n}個人出去，我要{n}個人回來。','外拓隊出發。基地少了{n}雙手，防線的空缺我記在心裡。'],
ret:['我們回到營地。返營{crew}人，帶回{food}份口糧、{alloy}合金。我在名冊上劃下消耗。','返營{crew}人。袋子比出發時重，人沒有比出發時多。','{crew}個人走回營地。我先看臉，再看貨。今天帶回{food}份口糧、{alloy}合金。'],
death:['我在名冊上劃掉{name}。這個空位不會再被填補。','{name}沒有回來。名牌我收進抽屜，沒有丟掉。'],
recruit:['{name}完成訓練。多一個能拿武器的人，也多一張要餵的嘴。','{name}站進隊列。我沒有說歡迎，只說了值守時間。'],
join:['又有人走進營地。我記下名字，不承諾任何事。','床位又少了。我沒有拒絕，也不知道這樣做對不對。'],
warning:['外圍出現敵影。我把還能站的人推到牆後。','警報響起。我沒有時間害怕，只有時間點名。'],
raidSafe:['襲擊退去了，這次沒有人死。我不敢把這當成運氣。','防線撐住了。我先數人，再數糧，順序不能反。'],
raidScratch:['他們沒有攻進來。路障上多了新的刮痕，耐久剩{hp}格。我用手摸過那些痕，下一次不會只是刮痕。','防線守住了，牆卻替我們挨了打，耐久剩{hp}格。我把修補排進明天，排在吃飯前面。'],
raidTie:['我們只是剛好撐住。少一個人，今晚的名冊就要少一行。','敵我一樣多，所以我們還站著。這不是勝利，只是還沒輪到我們輸。'],
raidLost:['防線破了。他們拿走{food}份口糧、{alloy}合金。我站在空掉的貨架前，算這些東西原本能撐幾天。','他們從缺口進來，又從缺口離開，帶走{food}份口糧、{alloy}合金。我一樣也沒攔住。'],
raidLostDeath:['防線破了。我沒能把每個人都帶到牆後。他們還拿走{food}份口糧、{alloy}合金。','缺口被撞開的時候，我站得太遠。之後的事，名冊會替我記住。'],
raidRise:['外圍的腳印變多了。他們學會了我們換班的時間，這一波的攻勢是{atk}。','來的人比上次多，攻勢{atk}。他們在看這座營地長大，也在等它犯錯。'],
hunger:'口糧只剩{food}份。我開始計算誰可以少吃一頓，包括我自己。',
build:['{what}完成。這裡又多了一樣我親手留下的東西。','{what}完成。我站在前面看了很久，它不會讓任何人復活，但能讓更多人撐下去。'],
cycle:['又過了一夜。風沙沒有停，我也沒有。','夜裡我聽著電台的雜訊入睡。醒來時人數沒有變少，這就算好消息。','值夜換了兩輪。我把今天的消耗寫進日誌，數字不好看。','又一夜。我不敢寫下希望，只寫下還活著的人數。'],
cycleHungry:'又一夜。口糧剩{food}份，我把自己的份量再減一半。',
choice:{echo:{trace:'我決定追那段呼號。如果是陷阱，後果由我承擔。',seal:'我封存了殘響頻道。我怕跟錯路，也怕那是死者的聲音。'},spring:{trace:'我安排了冷泉取樣。估錯的代價，是營裡的人。',seal:'我封存了冷泉通報。口渴還能再忍，死去的人不能再死一次。'}},
done:{echo:'我帶回中繼站紀錄，仍不敢說已知道原因。這可能只是重複播放的死者聲音。',spring:'冷泉取樣回來了。我仍然不知道這水能不能長期喝。'},
frag:[
['雜訊裡有人把同一句話唸了很多次：「……請不要回答我們。」每一次都比上一次更慢。我沒有回答。','又是那句「請不要回答我們」。這次背景裡多了一段折斷的天線聲。我關小音量，沒有關掉。'],
['外拓帶回半頁紀錄：「第七次嘗試。土壤仍然拒絕……」下一頁不見了。我翻遍背包，沒有找到。','那份「第七次嘗試」又多了一行字跡，像是別人後來補上的。缺的那一頁仍然缺著。'],
['一張航圖上，航道被人用筆描成安全色。描線的手很穩。我不知道是誰描的。','我再看那張航圖。安全色的航道終點，正是我們墜落的岩谷。我把它收起來，暫時不給任何人看。']],
roll:'備用電台吐出一段點名：五個呼號，沒有一個應答。我把名單折好放回口袋。不追，也不丟。'};
function storyFrag(st,time,out){const i=st.c.frag++;const set=T.frag[i%T.frag.length];out.push({t:time,k:'frag',x:set[Math.floor(i/T.frag.length)%set.length]});}
function events(prev,next,st){const out=[],t=next.time;
 if(!prev){for(const x of T.open)out.push({t,k:'open',x});return out;}
 if(!st.log.length&&!st.f.includes('resume')){st.f.push('resume');out.push({t,k:'open',x:T.resume});}
 const seen=new Set((prev.history||[]).map(e=>e.id));const fresh=(next.history||[]).filter(e=>!seen.has(e.id));
 const died=(next.crew||[]).filter(p=>!p.alive&&(prev.crew||[]).some(q=>q.id===p.id&&q.alive));
 for(const e of fresh){const k=e.id;
  if(e.type==='raid'&&(e.context==='基地'||e.context===undefined&&/^基地/.test(String(e.text)))){const res=['守住','抵住（平手）','失守'].includes(e.result)?e.result:/失守/.test(e.text)?'失守':/抵住/.test(e.text)?'抵住（平手）':'守住';const set=res==='失守'?(e.dead||/永久陣亡/.test(e.text)?T.raidLostDeath:T.raidLost):e.scratch?T.raidScratch:res==='守住'?T.raidSafe:T.raidTie;out.push({t:e.time,k:'raid',x:fill(pick(set,k),{food:e.food??0,alloy:e.alloy??0,hp:e.wallHp??0})});continue;}
  if(e.type==='warning'&&Number.isInteger(e.attack)){if(st.c.atk&&e.attack>st.c.atk)out.push({t:e.time,k:'raid',x:fill(pick(T.raidRise,k),{atk:e.attack})});st.c.atk=Math.max(st.c.atk,e.attack);}
  if(e.type==='warning'||e.type==='raid'){if(e.type==='raid'&&(died.length||/永久陣亡/.test(e.text)))continue;const last=[...st.log,...out].reverse().find(x=>x.k==='crisis');if(last&&e.time-last.t<CRISIS_GAP)continue;out.push({t:e.time,k:'crisis',x:pick(e.type==='warning'?T.warning:T.raidSafe,k)});}
  else if(e.type==='depart'){const n=(String(e.text).match(/(\d+)人/)||[])[1]||'';out.push({t:e.time,k:'depart',x:fill(pick(T.depart,k),{n})});}
  else if(e.type==='return'&&/^返營/.test(e.text)){const r=next.report||{};out.push({t:e.time,k:'return',x:fill(pick(T.ret,k),{crew:r.crew??'',food:r.food??0,alloy:r.alloy??0})});st.c.ret++;if(st.c.ret%2===0)storyFrag(st,e.time,out);}
  else if(e.type==='return'||e.type==='story'&&/抵營|返營/.test(e.text)&&!/未加入|留在/.test(e.text))out.push({t:e.time,k:'join',x:pick(T.join,k)});
  else if(e.type==='recruit'){const name=String(e.text).replace(/完成訓練.*$/,'').slice(0,20);out.push({t:e.time,k:'join',x:fill(pick(T.recruit,k),{name})});}
  else if(e.type==='build'&&/^(.{1,12})完成。$/.test(e.text)){out.push({t:e.time,k:'build',x:fill(pick(T.build,k),{what:e.text.slice(0,-3)})});}
 }
 for(const p of died)out.push({t,k:'death',x:fill(pick(T.death,p.id),{name:String(p.name||'').slice(0,20)})});
 const ps=prev.radio&&prev.radio.stories||{},ns=next.radio&&next.radio.stories||{};
 for(const id of Object.keys(T.choice)){const a=ps[id],b=ns[id];if(!b)continue;if(a&&!a.choice&&b.choice&&T.choice[id][b.choice])out.push({t,k:'choice',x:T.choice[id][b.choice]});if(a&&a.phase!=='done'&&b.phase==='done'){out.push({t,k:'choice',x:T.done[id]});if(id==='echo')storyFrag(st,t,out);}}
 if(Number.isFinite(prev.food)&&prev.food>5&&next.food<=5)out.push({t,k:'crisis',x:fill(T.hunger,{food:next.food})});
 if(Math.floor(next.time/CYCLE)>Math.floor(prev.time/CYCLE)){const n=Math.floor(next.time/CYCLE);out.push({t,k:'cycle',x:next.food<=8?fill(T.cycleHungry,{food:next.food}):T.cycle[n%T.cycle.length]});if(next.first&&!st.f.includes('roll')){st.f.push('roll');out.push({t,k:'echo',x:T.roll});}}
 return out;}
function update(story,prev,next){const st=sanitize(story);if(!next)return st;const add=events(prev,next,st).slice(0,PER_STEP);st.log=st.log.concat(add.map(e=>({t:Math.max(0,Math.floor(e.t||0)),k:e.k,x:String(e.x).slice(0,MAX_TEXT)}))).slice(-MAX_LOG);return st;}
const api={MAX_LOG,MAX_TEXT,MAX_NAME,CYCLE,KINDS,TEXT:T,cleanName,who,fresh,sanitize,update};
if(typeof module==='object'&&module.exports)module.exports=api;else root.StarfallStory=api;
})(typeof window!=='undefined'?window:globalThis);
