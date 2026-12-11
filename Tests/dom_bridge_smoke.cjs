const fs=require('fs'),vm=require('vm'),assert=require('assert');
const source=fs.readFileSync(process.env.TRANSLATEGPT_TEST_BRIDGE_PATH,'utf8');
function fixture(url='https://chatgpt.com/g/g-p-example-project/c/00000000-0000-4000-8000-000000000001',contentEditable=false,persisted={}) {
 class Field {get tagName(){return 'TEXTAREA'} get value(){return this.data||''} set value(v){this.data=v} focus(){} dispatchEvent(){} getClientRects(){return [1]}}
 const field=contentEditable ? {tagName:'DIV',isContentEditable:true,innerText:'',focus(){},getClientRects(){return [1]}} : new Field(),fields=[field],headings=[],button={disabled:false,getClientRects(){return [1]},click(){this.clicks=(this.clicks||0)+1}},messages=[],sends=[button],stops=[];
 const mode={innerText:'Thinking effort\nInstant',expanded:false,getClientRects(){return [1]},getAttribute(){return this.expanded?'true':'false'},click(){this.expanded=!this.expanded}};
 const sliders=[{getClientRects:()=>[1],getAttribute:n=>n==='aria-valuemin'?'0':'2',focus(){},dispatchEvent(){mode.innerText='Thinking effort\nInstant'}}];
 const storage=persisted.storage||new Map();let notify=()=>{},now=0;
 const context={URL,sessionStorage:{getItem:k=>storage.get(k)||null,setItem:(k,v)=>storage.set(k,v)},performance:{now:()=>now},DataTransfer:class{setData(type,text){this.text=text}},ClipboardEvent:class{constructor(type,options){Object.assign(this,options)}},MutationObserver:class{constructor(cb){notify=cb}observe(){}disconnect(){}},queueMicrotask:fn=>fn(),setTimeout:()=>{},location:new URL(url),getComputedStyle:()=>({visibility:'visible'}),HTMLTextAreaElement:Field,Event:class{},KeyboardEvent:class{},window:{name:persisted.name||'',getSelection(){return {removeAllRanges(){},addRange(){}}}},document:{createRange(){return {selectNodeContents(){}}},execCommand(action,ui,text){field.innerText=text;return true},querySelectorAll(s){return s.includes('prompt-textarea') ? fields : s === '[data-message-author-role="user"]' ? messages.filter(e=>e.getAttribute('data-message-author-role')==='user') : s === 'h4' ? headings : s.includes('Select ChatGPT model') ? [mode] : s.includes('slider') ? (mode.expanded?sliders:[]) : s.includes('stop-button') ? stops : s.includes('send-button') ? sends : messages}}};
 const fn=vm.runInNewContext(source,context);return {reload:()=>fixture(url,contentEditable,{storage,name:context.window.name}),advance:ms=>{now+=ms},notify:()=>notify(),field,fields,button,sends,stops,messages,headings,mode,run:r=>JSON.parse(fn(r))};
}
let f=fixture('https://chatgpt.com/c/unrelated');assert.equal(f.run({action:'prepare',id:'id',prompt:'p'}).state,'wrong_page');assert.equal(f.field.value,'');
f=fixture();f.field.value='user draft';assert.equal(f.run({action:'prepare',id:'id',prompt:'p'}).state,'occupied');assert.equal(f.field.value,'user draft');
f=fixture();assert.equal(f.run({action:'prepare',id:'id',prompt:'p'}).state,'prepared');f.field.value='changed draft';assert.equal(f.run({action:'send',id:'id',prompt:'p'}).state,'draft_mismatch');assert.equal(f.button.clicks||0,0);
f=fixture();f.run({action:'prepare',id:'request-1',prompt:'p'});assert.equal(f.run({action:'ready',id:'request-1',prompt:'p'}).state,'ready');assert.equal(f.run({action:'send',id:'request-1',prompt:'p'}).state,'send_attempted');assert.equal(f.button.clicks,1);
const msg=(role,text)=>({innerText:text,getAttribute:()=>role});f.messages.push(msg('user','old'),msg('assistant','old response'),msg('user','Request ID: request-1'),msg('assistant','该模型比较两幅图像。'));assert.equal(f.run({action:'poll',id:'request-1'}).text,'该模型比较两幅图像。');assert.equal(f.run({action:'poll',id:'different'}).state,'awaiting_submission');
console.log('DOM bridge smoke checks passed: target isolation, draft preservation, changed draft refusal, one send, response matching.');

f=fixture();assert.equal(f.run({action:'prepare',id:'ready-fast',prompt:'synthetic'}).readyForSend,true);f.field.value='changed';assert.equal(f.run({action:'send',id:'ready-fast',prompt:'synthetic'}).state,'draft_mismatch');assert.equal(f.button.clicks||0,0);
f=fixture();f.button.disabled=true;assert.equal(f.run({action:'prepare',id:'ready-delayed',prompt:'synthetic'}).readyForSend,false);
f=fixture();f.sends.push({disabled:false,getClientRects:()=>[1],click(){throw Error('ambiguous Send clicked')}});assert.equal(f.run({action:'prepare',id:'ready-ambiguous',prompt:'synthetic'}).readyForSend,false);
console.log('Prepared readiness hint passed: immediate-ready shortcut, delayed/ambiguous fallback, and changed-draft revalidation at Send.');
f=fixture();let profiled=f.run({action:'prepare',id:'profiled',prompt:'synthetic',profile:'1'});assert.equal(profiled.state,'prepared');assert(profiled.timingsMs.action_total>=0);profiled=f.run({action:'send',id:'profiled',prompt:'synthetic',profile:'1'});assert.equal(profiled.state,'send_attempted');assert(profiled.timingsMs.send_click>=0);assert.equal(f.button.clicks,1);console.log('Source-free DOM substage timing passed without changing one-send behavior.');

f=fixture(undefined,true);assert.equal(f.run({action:'prepare',id:'editor-request',prompt:'editor synthetic'}).state,'prepared');assert.equal(f.field.innerText,'editor synthetic');assert.equal(f.run({action:'ready',id:'editor-request',prompt:'editor synthetic'}).state,'ready');console.log('Contenteditable composer branch passed.');

f=fixture(); const heading=(label,text)=>({innerText:label,parentElement:{innerText:label+'\n'+text}}); f.headings.push(heading('You said:','Request ID: semantic-1'),heading('ChatGPT said:','该模型比较两幅图像。')); assert.equal(f.run({action:'poll',id:'semantic-1'}).text,'该模型比较两幅图像。'); assert.equal(f.run({action:'poll',id:'other-id'}).state,'awaiting_submission'); f.headings=[heading('You said:','Request ID: semantic-2'),heading('You said:','another user')]; console.log('Semantic heading response matching passed.');

f=fixture(); f.run({action:'prepare',id:'cancel-own',prompt:'owned'}); assert.equal(f.run({action:'cancel_prepared',id:'cancel-own',prompt:'owned'}).state,'cancelled'); assert.equal(f.field.value,''); f=fixture();f.run({action:'prepare',id:'cancel-changed',prompt:'owned'});f.field.value='new user draft';assert.equal(f.run({action:'cancel_prepared',id:'cancel-changed',prompt:'owned'}).state,'preserved');assert.equal(f.field.value,'new user draft');f=fixture();f.headings.push(heading('You said:','Request ID: no-answer'),heading('You said:','another request'));assert.equal(f.run({action:'poll',id:'no-answer'}).text,'');console.log('Cancellation draft ownership and semantic pair boundaries passed.');

f=fixture();const hidden={tagName:'DIV',isContentEditable:true,innerText:'hidden user draft',getClientRects:()=>[],focus(){throw Error('hidden input touched')}};f.fields.unshift(hidden);f.sends.unshift({disabled:true,getClientRects:()=>[],click(){throw Error('hidden send clicked')}});f.stops.push({getClientRects:()=>[]});assert.equal(f.run({action:'inspect'}).composerCount,1);assert.equal(f.run({action:'prepare',id:'visible-only',prompt:'p'}).state,'prepared');assert.equal(f.run({action:'send',id:'visible-only',prompt:'p'}).state,'send_attempted');assert.equal(hidden.innerText,'hidden user draft');assert.equal(f.button.clicks,1);f.fields.push(new (class{tagName='TEXTAREA';value='';getClientRects(){return[1]}})());assert.equal(f.run({action:'prepare',id:'ambiguous',prompt:'p'}).state,'missing_composer');console.log('Hidden composer/send/stop isolation and ambiguous visible composer refusal passed.');

f=fixture();f.mode.innerText='Thinking effort\nHigh';assert.equal(f.run({action:'prepare',id:'no-high',prompt:'p'}).state,'mode_changed');assert.equal(f.run({action:'ensure_instant'}).state,'mode_menu_opened');assert.equal(f.run({action:'ensure_instant'}).state,'mode_requested');assert.equal(f.run({action:'ensure_instant'}).state,'instant');assert.equal(f.mode.expanded,false);assert.equal(f.run({action:'inspect'}).instant,true);console.log('Instant-only submission and normal reasoning-slider selection passed.');
f=fixture();const picker={innerText:'Thinking',getClientRects:()=>[1],getAttribute:n=>n==='aria-haspopup'?'menu':null};f.field.closest=()=>({querySelectorAll:()=>[picker,{innerText:'',getClientRects:()=>[1],getAttribute:()=>null}]});
assert.equal(f.run({action:'inspect'}).instant,false);assert.equal(f.run({action:'prepare',id:'composer-high',prompt:'p'}).state,'mode_changed');assert.equal(f.field.value,'');
picker.innerText='Instant';assert.equal(f.run({action:'inspect'}).instant,true);assert.equal(f.run({action:'prepare',id:'composer-instant',prompt:'p'}).state,'prepared');
console.log('Message-box mode picker: not Instant blocks sending; Instant allows it.');
// Header model button gone (ChatGPT moved the control into the message box): the picker alone decides.
f=fixture();f.mode.getClientRects=()=>[];const only={innerText:'Thinking',expanded:false,getClientRects:()=>[1],getAttribute(n){return n==='aria-expanded'?String(this.expanded):n==='aria-haspopup'?'menu':null},click(){this.expanded=!this.expanded}};
f.field.closest=()=>({querySelectorAll:()=>[only]});
let inspected=f.run({action:'inspect'});assert.equal(inspected.instant,false);assert.deepEqual(inspected.modes,['Thinking']);
const item={innerText:'Instant\nAnswers right away',getClientRects:()=>[1],click(){only.innerText='Instant';only.expanded=false;item.clicked=true}};
f.messages.push({getClientRects:()=>only.expanded?[1]:[],getAttribute:()=>null,querySelectorAll:()=>[item,{innerText:'Thinking',getClientRects:()=>[1],click(){throw Error('wrong item')}}]});
assert.equal(f.run({action:'ensure_instant'}).state,'mode_menu_opened');assert.equal(f.run({action:'ensure_instant'}).state,'mode_requested');assert.ok(item.clicked);
assert.equal(f.run({action:'ensure_instant'}).state,'instant');assert.equal(f.run({action:'inspect'}).instant,true);
// No mode control at all: never treated as Instant.
f=fixture();f.mode.getClientRects=()=>[];assert.equal(f.run({action:'inspect'}).instant,false);assert.equal(f.run({action:'ensure_instant'}).state,'mode_unavailable');
assert.equal(f.run({action:'prepare',id:'no-mode',prompt:'p'}).state,'mode_changed');
// "GPT-6.2" as the button text with "Instant" drawn by a wrapper or label: counts as Instant; with Thinking it does not.
f=fixture();f.mode.innerText='GPT-6.2';f.mode.textContent='GPT-6.2';f.mode.parentElement={innerText:'GPT-6.2\nInstant'};
assert.equal(f.run({action:'inspect'}).instant,true);assert.equal(f.run({action:'prepare',id:'gpt62',prompt:'p'}).state,'prepared');
f=fixture();f.mode.innerText='GPT-6.2';f.mode.parentElement={innerText:'GPT-6.2 Thinking'};const seen=f.run({action:'inspect'});assert.equal(seen.instant,false);assert.ok(seen.modes[0].includes('Thinking'));
f=fixture();f.mode.innerText='GPT-6.2';assert.equal(f.run({action:'inspect'}).instant,false);
// Narrow/hidden window: the control only says "GPT-6.2"; its menu's checked item decides, then is trusted for 2 minutes.
f=fixture();f.mode.innerText='GPT-6.2';f.mode.expanded=false;
const instantItem={innerText:'Instant',checked:false,getClientRects:()=>[1],getAttribute(n){return n==='aria-checked'?String(this.checked):null},click(){this.checked=true;thinkingItem.checked=false;f.mode.expanded=false}};
const thinkingItem={innerText:'Thinking',checked:true,getClientRects:()=>[1],getAttribute(n){return n==='aria-checked'?String(this.checked):null},click(){}};
f.messages.push({getClientRects:()=>f.mode.expanded?[1]:[],getAttribute:()=>null,querySelectorAll:()=>[instantItem,thinkingItem]});
assert.equal(f.run({action:'inspect'}).instant,false);
const read1=f.run({action:'read_mode_menu'});assert.equal(read1.state,'mode_menu_opened');const read2=f.run({action:'read_mode_menu'});assert.deepEqual(read2.menu,['Instant','*Thinking']);assert.equal(f.mode.expanded,false);
assert.equal(f.run({action:'ensure_instant'}).state,'mode_menu_opened');assert.equal(f.run({action:'ensure_instant'}).state,'mode_requested');assert.ok(instantItem.checked);
assert.equal(f.run({action:'ensure_instant'}).state,'mode_menu_opened');assert.equal(f.run({action:'ensure_instant'}).state,'instant');
assert.equal(f.run({action:'inspect'}).instant,true);f.advance(121000);assert.equal(f.run({action:'inspect'}).instant,false);
console.log('Model-only label (GPT-6.2): effort read from the menu\'s checked item, Instant chosen when needed, trusted for 2 minutes.');
console.log('Mode picker moved into the message box: read there, switched to Instant through its menu; no control found never counts as Instant.');

f=fixture();assert.equal(f.run({action:'start',owner:'owner',claim:'1',id:'job1',prompt:'synthetic'}).state,'sent');assert.equal(f.button.clicks,1);assert.equal(f.run({action:'start',owner:'owner',id:'job1',prompt:'synthetic'}).state,'sent');assert.equal(f.button.clicks,1);assert.equal(f.run({action:'status',owner:'wrong',id:'job1'}).state,'wrong_owner');
f.messages.push(msg('user','Request ID: job1'),msg('assistant','译文'));f.notify();assert.equal(f.run({action:'status',owner:'owner',id:'job1'}).text,'译文');assert.equal(f.run({action:'complete',owner:'owner',id:'job1',expected:'译文'}).state,'completed');
f=fixture();f.field.value='private draft';assert.equal(f.run({action:'start',id:'job2',prompt:'synthetic'}).state,'failed');assert.equal(f.button.clicks||0,0);assert.equal(f.field.value,'private draft');
f=fixture();f.button.disabled=true;assert.equal(f.run({action:'start',id:'job3',prompt:'synthetic'}).state,'waitingReady');assert.equal(f.run({action:'stop_owned',id:'job3',prompt:'synthetic'}).state,'stopped');assert.equal(f.button.clicks||0,0);assert.equal(f.field.value,'');
f=fixture();f.button.disabled=true;f.run({action:'start',id:'job4',prompt:'synthetic'});f.field.value='changed by user';f.button.disabled=false;f.notify();assert.equal(f.run({action:'status',id:'job4'}).state,'failed');assert.equal(f.button.clicks||0,0);assert.equal(f.field.value,'changed by user');
f=fixture();f.run({action:'start',id:'job5',prompt:'synthetic'});let stopClicks=0;f.stops.push({getClientRects:()=>[1],click(){stopClicks++}});f.messages.push(msg('user','unrelated user request'));f.run({action:'stop_owned',id:'job5'});assert.equal(stopClicks,0);
console.log('PASS resident jobs: idempotent Start, nonce isolation, cached response, completion, draft refusal, pre-send cancellation, changed draft refusal, unrelated generation Stop refusal.');

f=fixture();f.run({action:'start',id:'owned-stop',prompt:'Request ID: owned-stop'});f.messages.push(msg('user','Request ID: owned-stop'));let ownStop=0;f.stops.push({getClientRects:()=>[1],click(){ownStop++;f.stops.length=0}});assert.equal(f.run({action:'stop_owned',id:'owned-stop'}).state,'stopped');assert.equal(ownStop,1);
f=fixture();f.button.disabled=true;f.run({action:'start',id:'delayed-send',prompt:'synthetic'});f.button.disabled=false;f.notify();assert.equal(f.button.clicks,1);f.notify();f.run({action:'start',id:'delayed-send',prompt:'synthetic'});assert.equal(f.button.clicks,1);
f=fixture();f.run({action:'start',id:'still-generating',prompt:'synthetic'});f.messages.push(msg('user','Request ID: still-generating'),msg('assistant','partial'));f.stops.push({getClientRects:()=>[1]});f.notify();assert.notEqual(f.run({action:'complete',id:'still-generating'}).state,'completed');assert.equal(f.run({action:'status',id:'still-generating'}).generating,true);
console.log('PASS resident stop acknowledgement, deferred readiness sends once, and active streaming cannot be completed.');

f=fixture(undefined,true);f.field.dispatchEvent=e=>{f.field.innerText=e.clipboardData.text};let exact='Synthetic: 12 images\nAccuracy 92.5%; do not remove negation. αβ';assert.equal(f.run({action:'start',id:'paste-multiline',prompt:exact,insertion:'paste'}).state,'sent');assert.equal(f.field.innerText,exact);assert.equal(f.button.clicks,1);
f=fixture(undefined,true);f.field.dispatchEvent=e=>{f.field.innerText='unexpected editor mutation'};assert.equal(f.run({action:'start',id:'paste-corrupt',prompt:'expected',insertion:'paste'}).state,'failed');assert.equal(f.button.clicks||0,0);assert.equal(f.field.innerText,'unexpected editor mutation');
f=fixture(undefined,true);assert.equal(f.run({action:'start',id:'paste-unsupported',prompt:'exact fallback',insertion:'paste'}).state,'sent');assert.equal(f.field.innerText,'exact fallback');assert.equal(f.button.clicks,1);
console.log('PASS in-memory paste: exact multiline/unicode, corrupted draft preserved with zero sends, unsupported handler fallback. No OS clipboard access.');

f=fixture();f.run({action:'start',id:'race-complete',prompt:'synthetic'});f.messages.push(msg('user','Request ID: race-complete'),msg('assistant','initial'));f.notify();assert.notEqual(f.run({action:'complete',id:'race-complete',expected:'stale text'}).state,'completed');assert.equal(f.run({action:'complete',id:'race-complete',expected:'initial'}).state,'completed');
console.log('PASS completion race: changed output cannot finalize stale text.');

f=fixture();f.button.disabled=true;f.run({action:'start',id:'deadline',prompt:'synthetic'});f.advance(4001);assert.equal(f.run({action:'status',id:'deadline'}).state,'failed');f.button.disabled=false;f.notify();assert.equal(f.button.clicks||0,0);
f=fixture();f.run({action:'start',id:'toolbar',prompt:'synthetic'});const answer=msg('assistant','partial');answer.isConnected=true;answer.closest=()=>({querySelectorAll:()=>[{disabled:false,getClientRects:()=>[1]}]});f.messages.push(msg('user','Request ID: toolbar'),answer);f.stops.push({getClientRects:()=>[1]});f.notify();assert.equal(f.run({action:'status',id:'toolbar'}).completionEvidence,false);f.stops.length=0;answer.innerText='complete';f.notify();assert.equal(f.run({action:'status',id:'toolbar'}).completionEvidence,true);f.stops.push({getClientRects:()=>[1]});f.notify();assert.equal(f.run({action:'status',id:'toolbar'}).completionEvidence,false);
console.log('PASS readiness deadline cannot send later; completion fast-path evidence requires request toolbar and stopped generation, and revokes on resumed streaming.');

// Recovery regressions: the marker is ours, persistent, and conversation-specific.
f=fixture();const original=f.run({action:'inspect',owner:'durable-owner',claim:'1'});const reloaded=f.reload();const restored=reloaded.run({action:'inspect',owner:'durable-owner'});assert.equal(restored.state,'ready');assert.equal(restored.owned,true);assert.notEqual(original.document,restored.document);assert.equal(reloaded.run({action:'start',owner:'durable-owner',document:original.document,id:'reload-race',prompt:'must not send'}).state,'document_changed');assert.equal(reloaded.button.clicks||0,0);assert.equal(reloaded.run({action:'start',owner:'durable-owner',document:restored.document,id:'new-doc',prompt:'new synthetic'}).state,'sent');assert.equal(reloaded.button.clicks,1);
assert.equal(reloaded.run({action:'inspect',owner:'intruder',claim:'1'}).state,'wrong_owner');
f=fixture();const clean=f.run({action:'inspect',owner:'proof',claim:'1'});assert.equal(f.run({action:'recover_status',owner:'proof',id:'never-started',document:clean.document}).safeUnsent,true);assert.equal(f.reload().run({action:'recover_status',owner:'proof',id:'lost-after-reload',document:clean.document}).safeUnsent,false);
for(const path of ['/c/00000000-0000-4000-8000-000000000001','/g/renamed-project/c/00000000-0000-4000-8000-000000000001/'])assert.equal(fixture('https://chatgpt.com'+path).run({action:'inspect'}).state,'ready');
assert.equal(fixture('https://chatgpt.com/c/wrong?target=/c/00000000-0000-4000-8000-000000000001').run({action:'inspect'}).state,'wrong_page');assert.equal(fixture('https://chatgpt.com.evil.invalid/c/00000000-0000-4000-8000-000000000001').run({action:'inspect'}).state,'wrong_page');
console.log('PASS recovery regressions: persistent ownership after real-context reload, changed-document zero-send guard, wrong-owner rejection, same-document unsent proof, lost-document no-replay, canonical route aliases and spoof isolation.');

// No-response settlement: a submitted job that never answers must not block later explicit requests, and is never resent.
const idleStart=id=>{const g=fixture();assert.equal(g.run({action:'start',owner:'idle',claim:'1',id,prompt:'Request ID: '+id}).state,'sent');assert.equal(g.button.clicks,1);return g;};
f=idleStart('no-answer');f.field.value='';f.messages.push(msg('user','Request ID: no-answer'));f.notify();
f.advance(19999);assert.equal(f.run({action:'status',owner:'idle',id:'no-answer'}).state,'sent');assert.equal(f.run({action:'stop_owned',owner:'idle',id:'no-answer'}).state,'sent');
f.advance(2);let settled=f.run({action:'status',owner:'idle',id:'no-answer'});assert.equal(settled.state,'failed');assert.equal(settled.failure,'no_response');assert.equal(settled.safeUnsent,false);
assert.equal(f.run({action:'recover_status',owner:'idle',id:'no-answer'}).state,'failed');assert.equal(f.button.clicks,1);
assert.equal(f.run({action:'start',owner:'idle',id:'after-no-answer',prompt:'Request ID: after-no-answer'}).state,'sent');assert.equal(f.button.clicks,2);
f=idleStart('slow-start');f.field.value='';f.messages.push(msg('user','Request ID: slow-start'));f.stops.push({getClientRects:()=>[1]});f.notify();
f.advance(30000);assert.equal(f.run({action:'status',owner:'idle',id:'slow-start'}).state,'sent');
f.stops.length=0;f.advance(19999);assert.equal(f.run({action:'status',owner:'idle',id:'slow-start'}).state,'sent');f.advance(2);assert.equal(f.run({action:'status',owner:'idle',id:'slow-start'}).failure,'no_response');
f=idleStart('ignored-send');f.advance(20001);settled=f.run({action:'status',owner:'idle',id:'ignored-send'});assert.equal(settled.failure,'send_not_accepted');assert.equal(f.field.value,'');assert.equal(f.button.clicks,1);
f=idleStart('user-edited');f.field.value='user typing';f.advance(20001);settled=f.run({action:'status',owner:'idle',id:'user-edited'});assert.equal(settled.failure,'no_response');assert.equal(f.field.value,'user typing');
f=idleStart('answered');f.field.value='';f.messages.push(msg('user','Request ID: answered'),msg('assistant','译文'));f.notify();f.advance(60000);assert.equal(f.run({action:'status',owner:'idle',id:'answered'}).state,'responding');
f=idleStart('unpolled');f.field.value='';f.messages.push(msg('user','Request ID: unpolled'));f.notify();
assert.equal(f.run({action:'start',owner:'idle',id:'too-early',prompt:'Request ID: too-early'}).state,'occupied');assert.equal(f.button.clicks,1);
f.advance(20001);assert.equal(f.run({action:'start',owner:'idle',id:'later',prompt:'Request ID: later'}).state,'sent');assert.equal(f.button.clicks,2);
console.log('PASS no-response settlement: unanswered submitted job fails after 20 s without Stop, visible generation extends it, only our exact unaccepted draft is removed, answered jobs unaffected, next explicit Start allowed; no automatic resend.');

// Layout: the rendered reply is rebuilt as Markdown instead of flattened text.
const node=(tag,kids=[],attrs={})=>{
 const e={nodeType:1,tagName:tag,hidden:!!attrs.hidden,childNodes:kids.map(k=>typeof k==='string'?{nodeType:3,nodeValue:k}:k),
  getAttribute:n=>attrs[n]===undefined?null:attrs[n],classList:{contains:c=>(attrs.class||'').split(' ').includes(c)}};
 e.children=e.childNodes.filter(k=>k.nodeType===1);
 Object.defineProperty(e,'textContent',{get:()=>e.childNodes.map(k=>k.nodeType===3?k.nodeValue:k.textContent).join('')});
 Object.defineProperty(e,'innerText',{get:()=>e.textContent});
 e.querySelector=s=>{const want=s.toUpperCase(),find=x=>{for(const k of x.children){if(k.tagName===want)return k;const hit=find(k);if(hit)return hit;}return null;};return find(e);};
 return e;
};
f=fixture();f.run({action:'start',owner:'layout',claim:'1',id:'layout',prompt:'Request ID: layout'});
const math=node('SPAN',[node('SPAN',[node('MATH',['x2']),node('ANNOTATION',['x^2'])],{class:'katex-mathml'}),node('SPAN',['x2'],{class:'katex-html','aria-hidden':'true'})],{class:'katex'});
const reply=node('DIV',[node('H4',['ChatGPT said:'],{class:'sr-only'}),node('DIV',[
 node('P',['第一段 ',node('STRONG',['重点']),'，见 ',node('CODE',['main.swift']),'，公式 ',math,'。']),
 node('UL',[node('LI',['项目一']),node('LI',[node('P',['项目二']),node('OL',[node('LI',['子项'])])])]),
 node('PRE',[node('DIV',['python',node('BUTTON',['Copy code'])]),node('CODE',['print(1)\n'],{class:'language-python'})]),
 node('H3',['小结']),node('P',['结束',node('SPAN',['隐藏'],{'aria-hidden':'true'})]),node('DIV',[node('BUTTON',['Copy'])])])],{'data-message-author-role':'assistant'});
f.messages.push(msg('user','Request ID: layout'),reply);f.notify();
const layout='第一段 **重点**，见 `main.swift`，公式 $x^2$。\n\n- 项目一\n- 项目二\n  1. 子项\n\n```python\nprint(1)\n```\n\n### 小结\n\n结束';
assert.equal(f.run({action:'status',owner:'layout',id:'layout'}).text,layout);
assert.equal(f.run({action:'complete',owner:'layout',id:'layout',expected:layout}).state,'completed');
f=fixture();f.run({action:'start',owner:'display',claim:'1',id:'display',prompt:'Request ID: display'});
const katex=tex=>node('SPAN',[node('SPAN',[node('MATH',['m']),node('ANNOTATION',[tex])],{class:'katex-mathml'}),node('SPAN',['m'],{class:'katex-html','aria-hidden':'true'})],{class:'katex'});
const displayed=node('DIV',[node('DIV',[node('P',['其中 ',katex('r_i'),'：']),node('P',[node('SPAN',[katex('\\frac{a}{b}')],{class:'katex-display'})])])],{'data-message-author-role':'assistant'});
f.messages.push(msg('user','Request ID: display'),displayed);f.notify();
assert.equal(f.run({action:'status',owner:'display',id:'display'}).text,'其中 $r_i$：\n\n$$\\frac{a}{b}$$');
f=fixture();f.run({action:'start',id:'flat',prompt:'Request ID: flat'});f.messages.push(msg('user','Request ID: flat'),msg('assistant','纯文本回复'));f.notify();
assert.equal(f.run({action:'status',id:'flat'}).text,'纯文本回复');
console.log('PASS layout: reply rebuilt as Markdown (paragraphs, bold, inline code, inline and displayed math, nested lists, fenced code, headings); controls, hidden and screen-reader text skipped; plain-text fallback.');
