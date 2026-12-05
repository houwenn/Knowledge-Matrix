"use strict";
const $=s=>document.querySelector(s);
const esc=x=>String(x??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"})[c]);
// Consistent 24px outline glyphs, Lucide-style.
const icons={
 home:'<rect x="3" y="3" width="7" height="9" rx="1"/><rect x="14" y="3" width="7" height="5" rx="1"/><rect x="14" y="12" width="7" height="9" rx="1"/><rect x="3" y="16" width="7" height="5" rx="1"/>',
 map:'<rect x="9" y="2" width="6" height="6" rx="1"/><rect x="2" y="16" width="6" height="6" rx="1"/><rect x="16" y="16" width="6" height="6" rx="1"/><path d="M12 8v4m-7 4v-3a1 1 0 0 1 1-1h12a1 1 0 0 1 1 1v3"/>',
 practice:'<rect x="8" y="3" width="8" height="4" rx="1"/><path d="M16 5h3a2 2 0 0 1 2 2v13a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2h3M8 12h8M8 16h6"/>',
 paper:'<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6M8 13h8M8 17h6"/>',
 source:'<rect x="3" y="5" width="4" height="15" rx="1"/><rect x="9" y="3" width="4" height="17" rx="1"/><path d="m16 5 4-1 3 15-4 1z"/>',
 report:'<path d="M3 12a9 9 0 1 1 9 9 9 9 0 0 1-6.7-3M3 12V5m0 7h7m2-4v5l3 2"/>',
 check:'<path d="m5 12 4 4L19 6"/>',
 target:'<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1"/>',
 clock:'<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>'
};
function icon(k){return '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+(icons[k]||icons.paper)+'</svg>'}
icons.menu='<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M9 4v16M5.5 9h1M5.5 13h1"/>';
icons.filter='<path d="M4 7h16M7 12h10M10 17h4"/><circle cx="8" cy="7" r="1" fill="currentColor"/><circle cx="15" cy="12" r="1" fill="currentColor"/>';
icons.grid='<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/>';
icons.back='<path d="m15 18-6-6 6-6M9 12h12"/>';
icons.close='<path d="m6 6 12 12M18 6 6 18"/>';
const NAV=[["home","学习总览","home"],["map","知识地图","map"],["practice","专项练习","practice"],["papers","试卷中心","paper"],["sources","资料库","source"],["report","学习记录","report"]];
let state, page="home", selectedNode="sql-select", groupFilter="全部", nodeFilter="", practiceFilter="全部", currentQ="", selectedChoice=null, confidence="sure", result=null;
let sourceFilter="", paperFilter="", kindFilter="", sectionFilter="", caseResponse="", caseReference=null, activeResource=null, importText="", importAuthorized=false;
let draft={title:"",url:"",text:"",nodes:[]}, suggestions=[], searched=false, saving=false, searchTerm="";
let sourceTab="textbook",sourceChapter="7";
let sidebarCollapsed=false, focusMode=false, layer="", pendingFilter=null, papersTab="past", importMode="paper", paperSession=null, position=0, saveTimer=null;
const groupIcons={"SQL 语言":"SQL","关系理论":"NF","事务与恢复":"TX","存储与索引":"IDX"};
function badge(status){const cls={"初步掌握":"good","薄弱":"bad","待巩固":"warn","待验证":"verify","可用于测试":"teal","出版社书目":"good","已核对入口":"verify","不保证完整":"warn","索引待授权":"warn","答对":"good","答错":"bad","正确":"good","错误":"bad"}[status]||"";return '<span class="badge '+cls+'">'+esc(status)+'</span>'}
function pip(status){return {"初步掌握":"good","薄弱":"bad","待巩固":"warn","待验证":"verify"}[status]||""}
function bars(n,klass=""){return '<div class="bar '+klass+'"><span style="width:'+Number(n||0)+'%"></span></div>'}
function btn(label,action,cls="",value=""){return '<button class="btn '+cls+'" data-action="'+action+'" data-value="'+esc(value)+'">'+esc(label)+'</button>'}
function nodeBy(id){return state.nodes.find(n=>n.id===id)}
function qBy(id){return state.questions.find(q=>q.id===id)}
function last(id){return state.attempts.filter(a=>a.qid===id).at(-1)}
function first(id){return state.attempts.find(a=>a.qid===id)}
function groups(){return [...new Set(state.nodes.map(n=>n.group))]}
function date(x){return new Intl.DateTimeFormat("zh-CN",{month:"2-digit",day:"2-digit",hour:"2-digit",minute:"2-digit"}).format(new Date(x))}
function title(s,sub,action=""){return '<div class="page-title"><div><h1>'+esc(s)+'</h1><p>'+esc(sub)+'</p></div>'+action+'</div>'}
function chip(label,action,active,value){return '<button class="chip'+(active?" on":"")+'" data-action="'+action+'" data-value="'+esc(value??label)+'">'+esc(label)+'</button>'}
function safeLink(url,label="查看来源"){if(!/^https?:\/\//i.test(url||""))return "";return '<a class="btn small" href="'+esc(url)+'" target="_blank" rel="noopener noreferrer">'+esc(label)+'</a>'}
let toastTimeout;
function toast(msg){const t=$("#toast");t.textContent=msg;t.classList.add("show");clearTimeout(toastTimeout);toastTimeout=setTimeout(()=>t.classList.remove("show"),2700)}
async function api(path,body){
  if(!window.AndroidKnowledge)throw new Error("本地数据库连接未就绪");
  const input=JSON.stringify(body??{});
  const res=JSON.parse(AndroidKnowledge.invoke(path,input));
  if(res.status<200||res.status>=300)throw new Error(res.data?.error||"请求失败");
  return res.data;
}
function requestId(){return globalThis.crypto?.randomUUID?.()??(Date.now().toString(36)+"-"+Math.random().toString(36).slice(2)+"-"+Math.random().toString(36).slice(2));}

function navigate(to){
 layer="";page=to;if(to==="practice"||to==="paperRun"){sidebarCollapsed=true;focusMode=true;}else focusMode=false;render();window.scrollTo({top:0,behavior:"instant"});
}
function iconBtn(k,label,action,value="",extra=""){return '<button class="icon-btn '+extra+'" data-action="'+action+'" data-value="'+esc(value)+'" aria-label="'+esc(label)+'" title="'+esc(label)+'">'+icon(k)+'<span>'+esc(label)+'</span></button>'}
function textbookFor(q){const rs=state.resources.filter(r=>r.type==="教材精读"&&r.nodes.includes(q.nodeId)),section=q.source.match(/教材章节自测（原创） · (\d+\.\d+)$/)?.[1];return (section?rs.find(r=>r.id==="textbook12-"+section):null)||rs[0]}
function textbookButton(q){const r=textbookFor(q);return r?btn("复习教材小节","read-resource","link",r.id):""}
function paperBy(id){return state.papers.find(p=>p.id===id)}
function original(q){return /^(公开真题摘录|个人原卷导入)/.test(q.source)}
function recalled(q){return /^(公开回忆题摘录|个人回忆卷导入)/.test(q.source)}
function sourceName(q){return q.source.startsWith("个人原卷导入")?"个人原卷":q.source.startsWith("个人回忆卷导入")?"个人回忆卷":original(q)?"原题":recalled(q)?"回忆原题":q.source.includes("改编")?"考点改编":q.source.includes("教材")?"教材练习":"练习题"}
function filterSummary(){return [sectionFilter?state.resources.find(r=>r.id===sectionFilter)?.title:"",nodeFilter?nodeBy(nodeFilter)?.name:groupFilter!=="全部"?groupFilter:"全部知识点",kindFilter==="single"?"单选":kindFilter==="case"?"案例":"",sourceFilter==="original"?"原题":sourceFilter==="recall"?"回忆题":sourceFilter==="practice"?"练习题":"",paperFilter?paperBy(paperFilter)?.title:""].filter(Boolean).join(" · ")}
function clearFilters(){groupFilter="全部";nodeFilter="";paperFilter="";kindFilter="";sourceFilter="";sectionFilter="";currentQ="";resetQuestion()}

function openNode(id){selectedNode=id;searchTerm="";navigate("map")}
function startPractice(id="",filter="全部",qid="",paper="",kind="",section=""){sectionFilter=section;nodeFilter=id;groupFilter="全部";practiceFilter=filter;paperFilter=paper;kindFilter=kind;sourceFilter="";currentQ=qid;resetQuestion();navigate("practice")}
function resetQuestion(){selectedChoice=null;confidence="sure";result=null;caseResponse="";caseReference=null;}
function readCase(){const el=$("#case-response");if(el)caseResponse=el.value;}
function stat(label,value,detail,ico){return '<div class="stat"><div class="label">'+esc(label)+icon(ico)+'</div><strong>'+value+'</strong><small>'+esc(detail)+'</small></div>'}
function recommendation(){
 const weak=state.nodes.filter(n=>n.status==="薄弱"||n.status==="待巩固").sort((a,b)=>a.score-b.score)[0];
 if(weak){const prerequisite=weak.prerequisites.map(nodeBy).find(n=>n.available>0&&(n.score===null||n.score<70));if(prerequisite)return {n:prerequisite,reason:"前置知识 · "+weak.name,kind:"复习建议"};return {n:weak,reason:"薄弱知识点",kind:"专项巩固"}}
 const n=state.nodes.find(n=>n.evidence<n.available)||state.nodes.find(n=>n.available>0)||state.nodes[0];
 return {n,reason:state.stats.answered===0?"开始知识测评":"优先练习未做题",kind:"继续学习"};
}
function home(){
 const s=state.stats,rec=recommendation();
 let modules=groups().map(g=>{const ns=state.nodes.filter(n=>n.group===g);const measured=ns.filter(n=>n.score!==null).length;return '<div class="module-row"><div class="module-ico">'+(groupIcons[g]||g.slice(0,2))+'</div><div class="module-name"><strong>'+esc(g)+'</strong><small>'+measured+' / '+ns.length+' 个知识点已测评</small></div><div class="mini-bar">'+bars(100*measured/ns.length)+'<small>'+Math.round(100*measured/ns.length)+'%</small></div></div>'}).join("");
 const recent=state.attempts.slice(-5).reverse().map(a=>'<div class="q-mini"><span><strong>'+a.qid+'</strong> · '+esc(nodeBy(a.nodeId).name)+'</span>'+badge(a.correct?"答对":"答错")+'<small>'+date(a.time)+'</small></div>').join("");
 return title("学习总览","数据库系统工程师 · 软考中级",btn("知识地图","nav","","map"))+
 '<section class="card study-focus"><div class="focus-main"><div class="focus-icon">'+icon("target")+'</div><div><div class="focus-meta">'+esc(rec.kind)+'</div><h2 class="focus-title">'+esc(rec.n.name)+'</h2><p>'+esc(rec.n.group)+' · '+esc(rec.reason)+'</p></div></div>'+btn("开始练习","practice-start","primary",rec.n.id)+'</section>'+
 '<div class="grid stats">'+stat("已练习",s.answered+'<span> / '+s.total+'</span>',"不同题目","practice")+stat("正确率",s.accuracy===null?"—":s.accuracy+'<span>%</span>',"含案例自评","check")+stat("已测评",s.measured+'<span> / '+state.nodes.length+'</span>',"知识节点","map")+stat("初步掌握",s.mastered+'<span> 项</span>',"已验证知识点","target")+'</div>'+
 '<div class="grid cols"><section class="card"><div class="card-head"><h2>知识模块</h2>'+btn("查看全部","nav","link","map")+'</div>'+modules+'</section><section class="card"><div class="card-head"><h2>最近学习</h2>'+btn("全部记录","nav","link","report")+'</div>'+(recent||'<div class="empty">'+icon("clock")+'<strong>暂无学习记录</strong><p>开始一次练习</p></div>')+'</section></div>'+
 '<div class="muted-line">知识库 '+state.nodes.length+' 节点 · '+state.dataset.openChapters+' 章开放教材 · '+(state.dataset.textbookSections||0)+' 节教材精读 · '+state.stats.total+' 道练习 · '+state.dataset.paperSources+' 份历年资料来源</div>';
}
function mapPage(){
 const search=searchTerm.toLowerCase();const listed=state.nodes.filter(n=>(n.name+" "+n.group+" "+n.description).toLowerCase().includes(search));
 const n=nodeBy(selectedNode)||state.nodes[0], predecessors=n.prerequisites.map(nodeBy), successors=state.nodes.filter(k=>k.prerequisites.includes(n.id)), qs=state.questions.filter(q=>q.nodeId===n.id), rs=state.resources.filter(r=>r.nodes.includes(n.id)).sort((a,b)=>Number(b.type==="教材精读")-Number(a.type==="教材精读"));
 let tree=groups().map(g=>{let ns=listed.filter(n=>n.group===g);return ns.length?'<div class="group-label"><span>'+esc(g)+'</span><span>'+ns.length+'</span></div>'+ns.map(k=>'<button class="node-btn '+(k.id===n.id?"selected":"")+'" data-action="node" data-value="'+k.id+'"><span class="node-pip '+pip(k.status)+'"></span><span class="node-name">'+esc(k.name)+'</span>'+badge(k.status)+'</button>').join(""):""}).join("");
 const deps=arr=>arr.length?'<div class="dep-list">'+arr.map(x=>'<button class="dep" data-action="node" data-value="'+x.id+'">'+esc(x.name)+badge(x.status)+'</button>').join("")+'</div>':'<p>无</p>';
 return title("知识地图","知识模块、掌握情况与学习依赖")+
 '<div class="knowledge-layout"><section class="card knowledge-list"><input class="search" id="node-search" placeholder="搜索知识点 / 模块" value="'+esc(searchTerm)+'" aria-label="搜索知识点">'+(tree||'<div class="empty">没有找到知识点</div>')+'</section>'+
 '<section class="card"><span class="kicker">'+esc(n.group)+' · '+esc(n.id.toUpperCase())+'</span><div class="detail-title"><h2>'+esc(n.name)+'</h2>'+badge(n.status)+'</div><p class="detail-desc">'+esc(n.description)+'</p><div class="scorebox"><div><small>掌握度估计</small><strong>'+(n.score===null?"未测评":n.score+"%")+'</strong></div><div><small>独立作答证据</small><strong>'+n.evidence+' / '+n.available+'</strong></div>'+bars(n.score)+'</div>'+
 '<div class="dep-list">'+(n.available?btn("练习此知识点","practice-start","primary",n.id)+btn("查看未做题","practice-unseen","",n.id):'<span class="muted-line">该节点当前无练习，可先阅读资料。</span>')+'</div>'+
 '<div class="detail-sect"><h3>前置知识</h3>'+deps(predecessors)+'</div>'+
 '<div class="detail-sect"><h3>后续知识</h3>'+deps(successors)+'</div>'+
 '<div class="detail-sect"><h3>关联练习 · '+qs.length+' 道</h3>'+qs.map(q=>'<div class="q-mini"><span><strong>'+q.id+'</strong> · '+esc(q.stem)+'</span>'+btn(last(q.id)?"再练一次":"答题","specific-q","small",q.id)+'</div>').join("")+'</div>'+
 '<div class="detail-sect"><h3>关联资料 · '+rs.length+' 条</h3>'+rs.map(r=>'<div class="q-mini"><span>'+esc(r.title)+'</span>'+badge(r.status)+(r.contentLength?btn("阅读","read-resource","small",r.id):safeLink(r.url))+'</div>').join("")+btn("管理资料","nav","small","sources")+'</div></section></div>';
}
function filtered(){
 let sectionNodes=sectionFilter?state.resources.find(r=>r.id===sectionFilter)?.nodes:undefined;
 let arr=state.questions.filter(q=>(!sectionNodes||sectionNodes.includes(q.nodeId))&&(!nodeFilter||q.nodeId===nodeFilter)&&(groupFilter==="全部"||nodeBy(q.nodeId).group===groupFilter)&&(!paperFilter||q.paper===paperFilter)&&(!kindFilter||q.kind===kindFilter)&&(!sourceFilter||sourceFilter==="original"&&original(q)||sourceFilter==="recall"&&recalled(q)||sourceFilter==="practice"&&!original(q)&&!recalled(q)));
 if(practiceFilter==="未做")arr=arr.filter(q=>!first(q.id)||q.id===currentQ&&result);
 if(practiceFilter==="错题")arr=arr.filter(q=>last(q.id)&&!last(q.id).correct||q.id===currentQ&&result);
 return arr;
}
function ensureQ(){const arr=filtered();if(!arr.some(q=>q.id===currentQ)){currentQ=arr[0]?.id||"";resetQuestion()}return arr}
function practice(){
 const arr=ensureQ(),q=qBy(currentQ),total=arr.length,index=arr.findIndex(q=>q.id===currentQ),done=arr.filter(q=>first(q.id)).length;
 const top='<div class="training-top compact-toolbar"><div class="training-title">'+iconBtn("menu",focusMode?"导航":"收起导航","toggle-focus")+'<div class="compact-title"><strong>专项练习</strong><span class="scope-text">'+esc(practiceFilter==="全部"?filterSummary():practiceFilter+" · "+filterSummary())+'</span></div></div><div class="training-tools"><span class="muted-count">'+done+' / '+total+' 已练习</span>'+iconBtn("filter","筛选","open-filter")+(total?iconBtn("grid","答题卡","open-card"):"")+'</div></div>';
 if(!q)return top+'<div class="card empty">'+icon("practice")+'<strong>没有符合条件的题目</strong><p>调整筛选条件，继续学习。</p>'+btn("重置筛选","clear-filters","primary")+'</div>';
 const n=nodeBy(q.nodeId),prev=first(q.id);
 let feedback="";
 if(result){
  const answer=q.kind==="case"?result.answerText:q.choices[result.answer];
  feedback='<div class="feedback '+(result.correct?"":"wrong")+'"><h3>'+(q.kind==="case"?(result.correct?"自评掌握":"自评待巩固"):(result.correct?"回答正确":"回答错误")+' · '+String.fromCharCode(65+result.answer))+'</h3><p>'+esc(answer)+'</p><p class="explanation"><strong>解析</strong>　'+esc(result.explanation||"暂无解析")+'</p><p class="feedback-node">'+esc(n.name)+' · '+esc(n.status)+' '+btn("查看知识点","node","link",n.id)+textbookButton(q)+'</p></div>';
 }
 const options=q.kind==='case'?'<div class="form-field"><label for="case-response">我的作答</label><textarea id="case-response" rows="4" maxlength="12000" '+(result||caseReference?"readonly":"")+' placeholder="填写解题过程和答案">'+esc(result?.response??caseResponse)+'</textarea></div>':q.choices.map((opt,i)=>'<button class="option '+(result?i===result.answer?"right":i===selectedChoice&&!result.correct?"wrong":"":i===selectedChoice?"selected":"")+'" data-action="choose" data-value="'+i+'" '+(result||saving?"disabled":"")+'><span class="letter">'+String.fromCharCode(65+i)+'</span><span>'+esc(opt)+'</span></button>').join("");
 return top+'<section class="card practice-card focused-card '+(q.kind==="case"?"case-card":"single-card")+'"><div class="question-body"><div class="question-progress"><span><strong>'+String(index+1).padStart(2,"0")+'</strong> / '+total+' · '+(q.kind==="case"?"案例分析":"单项选择")+'</span><div class="question-labels"><span class="badge teal">'+esc(n.name)+'</span><span class="badge">'+esc(sourceName(q))+'</span></div></div>'+bars((index+1)*100/total,"thin")+
 '<p class="stem">'+esc(q.stem)+'</p><div class="options">'+options+'</div>'+
 (result?feedback:caseReference?'<div class="feedback"><h3>参考答案</h3><p class="source-text">'+esc(caseReference.answerText)+'</p><p>'+esc(caseReference.explanation)+'</p></div>':"")+
 '<details class="question-info"><summary>题目详情</summary><p>'+esc(q.source)+' · '+esc(paperBy(q.paper)?.title||"")+' · '+esc(q.number)+'</p>'+btn("查看知识点","node","link",n.id)+'</details>'+'</div>'+
 '<div class="training-actions">'+(index>0?btn("上一题","step-question","","-1"):'<span></span>')+(result||caseReference?"":'<div class="confidence-line"><span>确信度</span><div class="segmented">'+[["sure","确定"],["unsure","不确定"],["guess","猜测"]].map(([v,l])=>chip(l,"confidence",confidence===v,v)).join("")+'</div></div>')+'<div class="action-right">'+(result?(index+1<total?btn("下一题","next-question","primary",q.id):btn("完成","practice-end","primary")):q.kind==="case"?(caseReference?btn("待巩固","case-grade","","0")+btn("掌握","case-grade","primary","1"):btn("对照答案","case-reference","primary")):'<button class="btn primary" data-action="submit" '+(selectedChoice===null||saving?"disabled":"")+'>'+(saving?"提交中…":"提交答案")+'</button>')+(index+1<total&&!result&&!caseReference?btn("跳过","step-question","link","1"):"")+'</div></div>'+'</section>';
}
function paperCard(p){
 const expected=p.expectedCount, count=p.availableCount||0, complete=!!p.complete, isPractice=!!p.practice;
 const status=isPractice?"教材练习卷":complete?"原卷题号齐全":p.numberedComplete?"题号齐全 · 含回忆题":count?"待补齐":"未入库";
 const btnText=p.activeSession?"继续练习":isPractice?"开始组卷":complete||p.numberedComplete?"开始整卷":count?"练习原题片段":"待导入";
 return '<section class="paper-subject"><div class="paper-subhead"><h3>'+esc(p.section)+(isPractice?' · 非真题':'')+'</h3><span class="small-status '+(complete?"good":"")+'">'+esc(status)+'</span></div><div class="paper-metric"><strong>'+count+'</strong> / '+expected+' <span>道'+(p.kind==="case"?"大题":"题")+'</span></div>'+bars(expected?count*100/expected:0,"paper-progress")+
 '<p class="paper-meta">'+(isPractice?"按教材知识组卷":count?(p.originalCount||0)+' 道原题'+(p.recallCount?' · '+p.recallCount+' 道回忆题':''):"等待导入原卷")+'</p>'+
 (p.activeSession?'<p class="resume-label">本次进度 '+p.activeSession.answered+' / '+p.activeSession.total+'</p>':p.lastSession?'<p class="resume-label">上次完成 '+p.lastSession.answered+' / '+p.lastSession.total+'</p>':'')+
 '<div class="paper-card-actions">'+(count||p.activeSession?btn(btnText,"paper-start","primary",p.id):btn(btnText,"paper-import","",p.id))+(p.lastSession?btn("回看","paper-resume","",p.lastSession.id):"")+'</div></section>';
}
function papers(){
 const rows=state.papers.filter(p=>p.year>0),years=[...new Set(rows.map(p=>p.year))].sort((a,b)=>b-a);
 const count=rows.reduce((a,p)=>a+(p.availableCount||0),0),full=rows.filter(p=>p.complete).length;
 return '<div class="page-title paper-title"><div><h1>试卷中心</h1><p>按考试年份与科目进行整卷训练</p></div>'+btn("导入试卷","open-import","")+'</div>'+
 '<div class="paper-toolbar"><div class="segmented">'+chip("历年真题","papers-tab",papersTab==="past","past")+chip("练习卷","papers-tab",papersTab==="practice","practice")+'</div><span class="muted-count">'+(papersTab==="past"?full+' / '+rows.length+' 科次完整 · 原题及回忆题 '+count+' 道':'独立练习 · 非真题')+'</span></div>'+
 (papersTab==="practice"?'<div class="year-card card"><div class="year-head"><div><h2>教材核心知识</h2><p>SQL、建模与关系理论 · 不作为真题</p></div>'+badge("练习卷")+'</div><div class="subject-grid">'+state.papers.filter(p=>p.year===0).map(paperCard).join("")+'</div></div>':
 years.map(y=>'<article class="year-card card"><div class="year-head"><div><h2>'+y+' 年 '+esc(rows.find(p=>p.year===y)?.session||"")+'</h2><p>软考 · 数据库系统工程师</p></div><span class="muted-count">'+rows.filter(p=>p.year===y&&p.complete).length+' / 2 科次完整</span></div><div class="subject-grid">'+rows.filter(p=>p.year===y).sort((a,b)=>a.kind==="single"?-1:1).map(paperCard).join("")+'</div></article>').join(""));
}
function paperRun(){
 const p=paperBy(paperSession.paperId),s=paperSession,total=s.total,idx=Math.min(position,total-1),item=s.items[idx],q=qBy(item.qid),finished=s.status==="submitted",mode=s.mode==="complete"?"整卷练习":s.mode==="practice"?"教材练习卷":s.mode==="recall"?"整卷练习 · 含回忆题":"原题片段练习";
 const label=finished?"交卷回顾":mode;
 const top='<div class="training-top compact-toolbar"><div class="training-title">'+iconBtn("back","返回","paper-exit")+iconBtn("menu",focusMode?"导航":"收起导航","toggle-focus")+'<div class="compact-title"><strong>'+esc(p.title)+'</strong><span class="scope-text">'+esc(label)+'</span></div></div><div class="training-tools"><span class="muted-count training-summary">已作答 '+s.answered+' / '+total+'</span>'+iconBtn("grid","答题卡","open-card")+(finished?"":btn("交卷","open-submit","primary"))+'</div></div>';
 const statLine=finished?'<div class="paper-result-strip"><span>已交卷</span><span>已作答 '+s.answered+' / '+total+'</span>'+(s.objective?'<span>单选正确 '+s.correct+' / '+s.objective+'</span>':"")+(s.caseTotal?'<span>案例自评 '+s.graded+' / '+s.caseTotal+'</span>':"")+'</div>':"";
 let options=q.kind==="case"?'<div class="form-field"><label for="paper-response">我的作答</label><textarea id="paper-response" rows="4" maxlength="12000" '+(finished?"readonly":"")+' placeholder="填写解题过程">'+esc(item.response)+'</textarea></div>':q.choices.map((opt,i)=>'<button class="option '+(finished?(i===item.answer?"right":i===item.choice?"wrong":""):i===item.choice?"selected":"")+'" data-action="paper-choice" data-value="'+i+'" '+(finished?"disabled":"")+'><span class="letter">'+String.fromCharCode(65+i)+'</span><span>'+esc(opt)+'</span></button>').join("");
 let review=finished?'<div class="feedback '+(q.kind==="single"&&!item.correct?"wrong":"")+'"><h3>'+ (q.kind==="single"?(item.answered?(item.correct?"回答正确":"回答错误"):"未作答")+' · '+String.fromCharCode(65+item.answer):"参考答案")+'</h3><p>'+esc(q.kind==="single"?q.choices[item.answer]:item.answerText)+'</p><p class="explanation">'+esc(item.explanation||"暂无解析")+'</p>'+(q.kind==="case"&&item.answered?(item.selfGrade===null?'<div class="dep-list">'+btn("已掌握","paper-grade","primary","1")+btn("待巩固","paper-grade","","0")+'</div>':badge(item.selfGrade===1?"自评掌握":"自评待巩固")):"")+'<p class="feedback-node">'+esc(nodeBy(q.nodeId).name)+' '+btn("查看知识点","node","link",q.nodeId)+textbookButton(q)+'</p></div>':"";
 return top+statLine+'<section class="card practice-card focused-card '+(q.kind==="case"?"case-card":"single-card")+'"><div class="question-body"><div class="question-progress"><span><strong>'+String(idx+1).padStart(2,"0")+'</strong> / '+total+' · '+(q.kind==="case"?"案例分析":"单项选择")+'</span><div class="question-labels"><span class="badge">'+esc(q.number)+' 题</span><span class="badge">'+esc(sourceName(q))+'</span></div></div>'+bars((idx+1)*100/total,"thin")+'<p class="stem">'+esc(q.stem)+'</p><div class="options">'+options+'</div>'+review+'</div>'+
 '<div class="training-actions">'+(idx>0?btn("上一题","paper-step","","-1"):"<span></span>")+'<div class="action-right">'+(!finished&&q.kind==="single"&&item.choice!==null?btn("清除选项","paper-clear","link"):"")+(idx+1<total?btn("下一题","paper-step","primary","1"):finished?btn("返回试卷","paper-exit","primary"):btn("检查答题卡","open-card","primary"))+'</div></div></section>';
}
function filterLayer(){
 const f=pendingFilter;const sel=(id,label,opts,val)=>'<label class="filter-field"><span>'+label+'</span><select id="'+id+'">'+opts.map(([v,l])=>'<option value="'+esc(v)+'" '+(v===val?"selected":"")+'>'+esc(l)+'</option>').join("")+'</select></label>';
 return '<div class="layer-body"><h2>筛选题目</h2><p class="layer-sub">只保留当前需要训练的内容。</p><div class="filter-fields">'+sel("draft-status","练习状态",[["全部","全部"],["未做","未做"],["错题","错题"]],f.status)+sel("draft-section","教材小节",[["","全部小节"],...state.resources.filter(r=>r.type==="教材精读").map(r=>[r.id,r.title])],f.section)+sel("draft-group","知识模块",[["全部","全部模块"],...groups().map(g=>[g,g])],f.group)+sel("draft-node","知识点",[["","全部知识点"],...state.nodes.filter(n=>f.group==="全部"||n.group===f.group).map(n=>[n.id,n.name])],f.node)+sel("draft-kind","题型",[["","全部题型"],["single","单项选择"],["case","案例分析"]],f.kind)+sel("draft-source","题目来源",[["","全部来源"],["original","原题"],["recall","回忆题"],["practice","改编与教材练习"]],f.source)+sel("draft-paper","年份 / 试卷",[["","全部试卷"],...state.papers.map(p=>[p.id,p.title])],f.paper)+'</div><div class="layer-footer">'+btn("重置","reset-draft","")+btn("应用筛选","apply-filter","primary")+'</div></div>';
}
function answerLayer(){
 const isPaper=page==="paperRun",arr=isPaper?paperSession.items:filtered(),completed=isPaper?paperSession.answered:arr.filter(q=>first(q.id)).length,submitted=isPaper&&paperSession.status==="submitted";
 const grid=arr.map((x,i)=>{const a=isPaper?x:last(x.id),selected=isPaper?i===position:x.id===currentQ,answered=isPaper?x.answered:!!a;const style=answered?(isPaper&&!submitted?"marked":a.correct===true?"done":a.correct===false?"err":"marked"):"";return '<button class="q-chip '+style+' '+(selected?"selected":"")+'" data-action="'+(isPaper?"paper-jump":"question")+'" data-value="'+esc(isPaper?i:x.id)+'">'+(i+1)+'</button>'}).join("");
 return '<div class="layer-body"><h2>答题卡</h2><p class="layer-sub">已作答 '+completed+' / '+arr.length+'</p><div class="q-grid large">'+grid+'</div><div class="legend"><span><i></i>未作答</span><span><i class="green"></i>'+(isPaper&&!submitted?"已作答":"正确")+'</span>'+(isPaper&&!submitted?"":'<span><i class="red"></i>错误</span>')+'</div>'+(isPaper&&!submitted?'<div class="layer-footer">'+btn("继续答题","close-layer","")+btn("确认交卷","open-submit","primary")+'</div>':"")+'</div>';
}
function importLayer(){
 const paper=importMode==="paper",sample=paper?'{\n  "paperId": "2025-single",\n  "sourceKind": "original",\n  "sourceTitle": "我的正版试卷",\n  "questions": [\n    {"number": 1, "nodeId": "rel-model", "stem": "题干",\n     "choices": ["A","B","C","D"], "answer": 0, "explanation": "解析"}\n  ]\n}':'[{"paper":"2025-single","number":"1","nodeId":"rel-model","kind":"single","stem":"题干","choices":["A","B","C","D"],"answer":0}]';
 return '<div class="layer-body"><h2>导入试卷 / 试题</h2><p class="layer-sub">导入有权使用的 JSON 文件，本机保存。</p><div class="segmented">'+chip("整卷／原题片段","import-mode",paper,"paper")+chip("普通练习题","import-mode",!paper,"questions")+'</div><details class="info-details"><summary>导入格式</summary><pre class="json-example">'+esc(sample)+'</pre><p>原卷每科可一次导入 75 道单选或 5 道案例。题号使用原卷连续编号；案例题提供 answerText，单选答案从 0 开始。回忆卷 sourceKind 填 recall，不能冒充原卷。可重复导入已核对的相同题。</p><p>试卷编号：'+state.papers.filter(p=>p.year>0).map(p=>esc(p.id)).join("、")+'</p></details><div class="form-field"><label for="question-file">选择 JSON 文件（可选）</label><input type="file" id="question-file" accept=".json,application/json"><label for="question-json">试卷内容</label><textarea rows="12" id="question-json" maxlength="900000" placeholder="'+esc(sample)+'">'+esc(importText)+'</textarea></div><label class="check-label"><input type="checkbox" id="question-authorized" '+(importAuthorized?"checked":"")+'> 我有权将这些资料用于个人学习</label><div class="layer-footer">'+btn("取消","close-layer","")+btn(saving?"导入中…":"导入","import-questions","primary")+'</div></div>';
}
function renderLayer(){
 const el=$("#layer");if(!layer){el.innerHTML="";el.hidden=true;return;}el.hidden=false;
 const content=layer==="filter"?filterLayer():layer==="card"?answerLayer():layer==="import"?importLayer():'<div class="layer-body"><h2>确认交卷</h2><p class="layer-sub">已作答 '+paperSession.answered+' / '+paperSession.total+' 道。交卷后不可修改答案；案例题可对照参考答案自评。</p><div class="layer-footer">'+btn("继续答题","close-layer","")+btn("交卷并查看结果","submit-paper","primary")+'</div></div>';
 el.innerHTML='<button class="layer-shade" data-action="close-layer" aria-label="关闭"></button><section class="drawer" role="dialog" aria-modal="true">'+iconBtn("close","关闭","close-layer","","drawer-close")+content+'</section>';
}
async function savePaper(newPos,choice,clear=false){
 if(!paperSession||paperSession.status!=="active")return;
 const item=paperSession.items[position],q=qBy(item.qid),f={sessionId:paperSession.id,qid:item.qid,position:newPos};
 if(q.kind==="case"){f.response=$("#paper-response")?.value??item.response;}
 else if(choice!==undefined||clear)f.choice=clear?null:choice;
 const d=await api("paper-save",f);paperSession=d.session;
}
async function enterPaper(paperId,sessionId){
 let d=sessionId?await api("paper-get",{sessionId}):await api("paper-start",{paperId,allowPartial:true});
 if(d.state)state=d.state;paperSession=d.session;position=paperSession.status==="submitted"?0:paperSession.position;focusMode=false;navigate("paperRun");
}
async function exitPaper(){
 if(saveTimer){clearTimeout(saveTimer);saveTimer=null;}await savePaper(position);state=await api("bootstrap");paperSession=null;navigate("papers");
}
function appBack(){
 if(layer){layer="";renderLayer();return true}
 if(page==="paperRun"){exitPaper().catch(e=>toast(e.message));return true}
 if(page==="sources"&&activeResource){activeResource=null;render();return true}
 if(page!=="home"){navigate("home");return true}
 return false;
}
const chapterNames=["计算机系统知识","程序语言基础知识","数据结构与算法","操作系统基础","网络基础知识","数据库技术基础","关系数据库","SQL 语言","非关系型数据库 NoSQL","系统开发与运行","数据库设计","事务管理","云计算与大数据处理","数据库主流应用技术","标准化和知识产权","数据库设计与案例分析"];
function textbookIndex(){
 const all=state.resources.filter(r=>r.type==="教材精读"),rs=all.filter(r=>r.id.startsWith("textbook12-"+sourceChapter+"."));
 const options=chapterNames.map((x,i)=>'<option value="'+(i+1)+'" '+(String(i+1)===sourceChapter?"selected":"")+'>'+String(i+1).padStart(2,"0")+' · '+esc(x)+'</option>').join("");
 return '<section class="card textbook-index"><div class="textbook-heading"><div><h2>数据库系统工程师教程（第4版）</h2><p>16 章 · '+all.length+' 节 · 纸书 / PDF 页码定位</p></div><label class="chapter-picker"><span>章节</span><select id="source-chapter" aria-label="选择教材章节">'+options+'</select></label></div><h3 class="chapter-heading">第 '+sourceChapter+' 章 · '+esc(chapterNames[Number(sourceChapter)-1])+'</h3>'+rs.map(r=>{let qs=state.questions.filter(q=>r.nodes.includes(q.nodeId)),done=qs.filter(q=>first(q.id)).length;return '<div class="textbook-row"><div class="textbook-row-main"><strong>'+esc(r.title)+'</strong><small>'+esc(r.description.match(/印刷页 [^·]+/)?.[0]?.trim()||"")+' · '+r.nodes.length+' 知识点 · '+done+'/'+qs.length+' 题已练</small></div><div class="dep-list">'+btn("阅读","read-resource","small primary",r.id)+(qs.length?btn("练习","study-section","small",r.id):"")+'</div></div>'}).join("")+'</section>';
}
function sources(){
 if(activeResource){const r=state.resources.find(r=>r.id===activeResource.id),nodes=r?.nodes||[],textbook=activeResource.type==="教材精读",qs=state.questions.filter(q=>nodes.includes(q.nodeId));return title(activeResource.title,textbook?"教材学习笔记":"资料阅读",btn("返回资料库","close-resource",""))+'<section class="card reader"><div class="res-top">'+badge(activeResource.status)+safeLink(activeResource.url,"原文来源")+'</div><p class="muted-line">'+esc(activeResource.description)+'</p><p class="muted-line">'+esc(activeResource.license)+'</p><div class="reader-body">'+esc(activeResource.text)+'</div>'+(nodes.length?'<div class="detail-sect"><h3>关联知识点</h3><div class="dep-list">'+nodes.map(id=>btn(nodeBy(id).name,"node","small",id)).join("")+'</div></div>':"")+(textbook&&qs.length?'<div class="detail-sect">'+btn("练习本节 · "+qs.length+" 题","study-section","primary",r.id)+'</div>':"")+'</section>';}
 const header=title("资料库","教材精读、开放教材与个人资料",btn("添加资料","focus-import","primary"))+'<div class="paper-toolbar"><div class="segmented">'+chip("教材精读","source-tab",sourceTab==="textbook","textbook")+chip("开放教材","source-tab",sourceTab==="open","open")+chip("其他资料","source-tab",sourceTab==="other","other")+'</div></div>';
 if(sourceTab==="textbook")return header+textbookIndex();
 const resources=state.resources.filter(r=>sourceTab==="open"?r.type==="开放教材":r.type!=="开放教材"&&r.type!=="教材精读");
 return header+
 '<div class="grid resource-grid">'+resources.map(r=>'<section class="card resource-card"><div class="res-top"><span class="type">'+esc(r.type)+'</span>'+badge(r.status)+'</div><h3>'+esc(r.title)+'</h3><p>'+esc(r.description)+'</p>'+(r.contentLength?'<div class="source-text">'+esc(r.excerpt)+(r.contentLength>140?'…':'')+'</div>':"")+(r.nodes.length?'<div class="dep-list">'+(r.nodes.length<=4?r.nodes.map(id=>btn(nodeBy(id).name,"node","small",id)).join(""):'<span class="badge teal">已关联 '+r.nodes.length+' 个节点</span>')+'</div>':"") + (r.contentLength?btn('阅读资料','read-resource','small primary',r.id):'')+safeLink(r.url)+'</section>').join("")+'</div>'
 +(sourceTab==="other"?
  '<section class="card section" id="import-section"><div class="card-head"><h2>导入参考文本</h2><span class="badge teal">文本关联</span></div><div class="import-layout"><div><div class="form-field"><label for="source-title">资料标题</label><input id="source-title" maxlength="160" value="'+esc(draft.title)+'" placeholder="例如：我的数据库课程笔记"></div><div class="form-field"><label for="source-url">来源链接（选填）</label><input id="source-url" type="url" maxlength="1000" value="'+esc(draft.url)+'" placeholder="https://..."></div><div class="form-field"><label for="source-body">文本内容</label><textarea id="source-body" rows="6" maxlength="50000" placeholder="例如：LEFT JOIN 保留左表记录，未匹配的右表字段为 NULL。">'+esc(draft.text)+'</textarea><small>请使用有权导入的资料。</small></div>'+btn("生成关联建议","suggest","primary")+'</div><div><h3>候选知识节点</h3><p style="font-size:13px;margin:6px 0 12px">选择关联节点（支持多选）。</p>'+
 (searched?(suggestions.length?suggestions.map(x=>'<div class="suggestion"><strong>'+esc(x.name)+'</strong> · 命中 '+esc(x.hits.join("、"))+'</div>').join(""):'<div class="notice amber">未匹配到知识点，请手动选择。</div>'):"")+
 '<div class="import-choices">'+state.nodes.map(n=>'<label class="check-label"><input type="checkbox" data-node-check="'+n.id+'" '+(draft.nodes.includes(n.id)?"checked":"")+'> '+esc(n.name)+'</label>').join("")+'</div>'+btn(saving?"保存中…":"确认并保存关联","save-resource","primary")+'</div></div></section>':"");
}
function report(){
 let attempted=state.attempts.slice().reverse();
 return title("学习记录","答题历史与知识测评记录",btn("继续练习","practice-start","primary"))+
 '<div class="grid stats">'+stat("累计作答",state.stats.attempts,"包含复答","practice")+stat("不同题目",state.stats.answered,"独立作答","target")+stat("整体正确率",state.stats.accuracy===null?"—":state.stats.accuracy+"<span>%</span>","含案例自评","check")+stat("初步掌握",state.stats.mastered,"初步测评结果","map")+'</div>'+
 '<section class="card"><div class="card-head"><h2>答题历史</h2><span class="badge">'+attempted.length+' 条记录</span></div>'+(attempted.length?'<div class="table-wrap"><table class="data-table"><thead><tr><th>时间</th><th>题目 / 知识点</th><th>作答结果</th><th>确信度</th><th>证据类型</th><th>操作</th></tr></thead><tbody>'+attempted.map(a=>'<tr><td>'+date(a.time)+'</td><td><strong>'+a.qid+'</strong><small>'+esc(nodeBy(a.nodeId).name)+'</small></td><td>'+badge(qBy(a.qid)?.kind==='case'?(a.correct?'自评掌握':'自评待巩固'):(a.correct?'正确':'错误'))+'</td><td>'+{"sure":"很确定","unsure":"不太确定","guess":"猜测"}[a.confidence]+'</td><td>'+(first(a.qid)===a?"首次":"复答")+'</td><td>'+btn("重新练习","specific-q","small",a.qid)+'</td></tr>').join("")+'</tbody></table></div>':'<div class="empty">'+icon("report")+'<strong>还没有学习记录</strong><p>暂无答题记录。</p></div>')+'</section>'+
 '<details class="info-details"><summary>掌握度计算规则</summary><p>首次答对按确信度计 100 / 70 / 40 分，答错计 0。至少两道不同题确信答对才标记初步掌握；复答不新增独立证据。案例分析按用户自评计入；未校准难度或遗忘模型。</p></details>';
}
function render(){
 const active=page==="paperRun"?"papers":page,training=page==="practice"||page==="paperRun";
 $(".shell").classList.toggle("nav-collapsed",sidebarCollapsed);
 $(".shell").classList.toggle("focus-mode",training&&focusMode);
 $(".shell").classList.toggle("training",training);
 $("#nav").innerHTML=NAV.map(([id,label,k])=>'<button class="nav-btn '+(active===id?"active":"")+'" data-action="nav" data-value="'+id+'" aria-label="'+label+'" title="'+label+'" '+(active===id?'aria-current="page"':"")+'>'+icon(k)+'<span>'+esc(label)+'</span></button>').join("");
 $("#mode").textContent=state.mode;
 $("#breadcrumb").textContent=NAV.find(n=>n[0]===active)[1];
 $("#nav-toggle-label").textContent=sidebarCollapsed?"展开导航":"收起导航";
 $("#page").innerHTML=({home,map:mapPage,practice,papers,sources,report,paperRun})[page]();
 renderLayer();
}
function readDraft(){if(page==="sources"&&$("#source-title")){draft.title=$("#source-title").value;draft.url=$("#source-url").value;draft.text=$("#source-body").value;draft.nodes=[...document.querySelectorAll("[data-node-check]:checked")].map(el=>el.dataset.nodeCheck)}}
document.addEventListener("click",async e=>{
 const el=e.target.closest("[data-action]");if(!el||!state||el.disabled)return;let a=el.dataset.action,v=el.dataset.value||"";
 if(page==="sources")readDraft();if(page==="practice")readCase();if(layer==="import"){importText=$("#question-json")?.value??importText;importAuthorized=$("#question-authorized")?.checked??importAuthorized;}
 try{
 if(a==="nav"){if(page==="paperRun"){await exitPaper();}activeResource=null;navigate(v)}
 if(a==="toggle-sidebar"){if(page==="paperRun"){await savePaper(position)}sidebarCollapsed=!sidebarCollapsed;focusMode=false;render()}
 if(a==="toggle-focus"){if(page==="paperRun"){await savePaper(position)}focusMode=!focusMode;sidebarCollapsed=true;render()}
 if(a==="open-filter"){pendingFilter={group:groupFilter,node:nodeFilter,kind:kindFilter,source:sourceFilter,paper:paperFilter,status:practiceFilter,section:sectionFilter};layer="filter";renderLayer()}
 if(a==="reset-draft"){pendingFilter={group:"全部",node:"",kind:"",source:"",paper:"",status:"全部",section:""};renderLayer()}
 if(a==="apply-filter"){groupFilter=pendingFilter.group;nodeFilter=pendingFilter.node;kindFilter=pendingFilter.kind;sourceFilter=pendingFilter.source;paperFilter=pendingFilter.paper;practiceFilter=pendingFilter.status||"全部";sectionFilter=pendingFilter.section||"";currentQ="";resetQuestion();layer="";render()}
 if(a==="clear-filters"){clearFilters();practiceFilter="全部";render()}
 if(a==="open-card"){if(page==="paperRun"){await savePaper(position)}layer="card";renderLayer()}
 if(a==="close-layer"){layer="";renderLayer()}
 if(a==="papers-tab"){papersTab=v;render()}
 if(a==="open-import"||a==="paper-import"){importMode="paper";layer="import";renderLayer()}
 if(a==="import-mode"){importMode=v;importText="";renderLayer()}
 if(a==="paper-start"){await enterPaper(v)}
 if(a==="paper-resume"){await enterPaper("",v)}
 if(a==="paper-exit"){await exitPaper()}
 if(a==="paper-choice"){await savePaper(position,Number(v));render()}
 if(a==="paper-clear"){await savePaper(position,undefined,true);render()}
 if(a==="paper-step"||a==="paper-jump"){const dest=a==="paper-step"?position+Number(v):Number(v);if(dest>=0&&dest<paperSession.total){if(saveTimer){clearTimeout(saveTimer);saveTimer=null;}await savePaper(dest);position=dest;layer="";render();window.scrollTo({top:0,behavior:"instant"})}}
 if(a==="open-submit"){await savePaper(position);layer="submit";renderLayer()}
 if(a==="submit-paper"){await savePaper(position);const d=await api("paper-submit",{sessionId:paperSession.id});paperSession=d.session;state=d.state;position=0;layer="";render();window.scrollTo({top:0,behavior:"instant"});toast("已交卷")}
 if(a==="paper-grade"){const d=await api("paper-grade",{sessionId:paperSession.id,qid:paperSession.items[position].qid,grade:Number(v)});paperSession=d.session;state=d.state;render()}
 if(a==="step-question"){const arr=filtered(),i=arr.findIndex(q=>q.id===currentQ)+Number(v);if(i>=0&&i<arr.length){currentQ=arr[i].id;resetQuestion();render();window.scrollTo({top:0,behavior:"instant"})}}
 if(a==="practice-end"){navigate("report")}

 if(a==="node"){if(page==="paperRun")await exitPaper();openNode(v)}
 if(a==="practice-start")startPractice(v);
 if(a==="paper-practice")startPractice("","全部","",v);
 if(a==="read-resource"){if(page==="paperRun")await exitPaper();activeResource=await api("resource-detail?id="+encodeURIComponent(v));if(activeResource.type==="教材精读"){sourceTab="textbook";sourceChapter=v.split("-").at(-1).split(".")[0]}else if(activeResource.type==="开放教材")sourceTab="open";else sourceTab="other";navigate("sources");}
 if(a==="close-resource"){activeResource=null;render();}
 if(a==="focus-question-import")$("#question-import").scrollIntoView({behavior:"smooth"});
 if(a==="import-questions"){if(saving)return;if(!importAuthorized){toast("请先确认有权导入");return}let data;try{data=JSON.parse(importText)}catch{toast("JSON 格式错误");return}saving=true;render();try{const d=await api(importMode==="paper"?"import-paper":"import-questions",{data,authorized:true});state=d.state;importText="";importAuthorized=false;layer="";toast("试题导入完成")}finally{saving=false;render()}}
 if(a==="practice-unseen")startPractice(v,"未做");
 if(a==="specific-q")startPractice(qBy(v).nodeId,"全部",v);
 if(a==="practice-filter"){practiceFilter=v;currentQ="";resetQuestion();render()}
 if(a==="question"){layer="";currentQ=v;resetQuestion();render();window.scrollTo({top:0,behavior:"instant"})}
 if(a==="choose"){const y=$(".question-body")?.scrollTop||0;selectedChoice=Number(v);render();$(".question-body").scrollTop=y}
 if(a==="confidence"){const y=$(".question-body")?.scrollTop||0;confidence=v;render();$(".question-body").scrollTop=y}
 if(a==="submit"){
   if(saving||selectedChoice===null)return;
   const params={qid:currentQ,choice:selectedChoice,confidence,requestId:requestId()};saving=true;render();
   try{const d=await api("attempt",params);state=d.state;result=d.result;toast("答题记录已保存")}
   finally{saving=false;render();$(".feedback")?.scrollIntoView({block:"nearest"})}
 }
 if(a==="case-reference"){if(!caseResponse.trim()){toast("请先填写作答");return}caseReference=await api("case-reference",{qid:currentQ,response:caseResponse});render();$(".feedback")?.scrollIntoView({block:"nearest"});}
 if(a==="case-grade"){if(saving||!caseReference)return;saving=true;render();try{const d=await api("attempt",{qid:currentQ,choice:v,response:caseResponse,confidence,requestId:requestId()});state=d.state;result=d.result;toast("自评已保存")}finally{saving=false;render()}}
 if(a==="next-question"){
   const arr=filtered(), idx=arr.findIndex(q=>q.id===currentQ);const next=arr[(idx+1)%arr.length];
   if(arr.length===1){startPractice()}
   else{currentQ=next?.id||"";resetQuestion();render();window.scrollTo({top:0,behavior:"instant"})}
 }
 if(a==="source-tab"){sourceTab=v;activeResource=null;render()}
 if(a==="study-section"){activeResource=null;startPractice("","全部","","","",v)}
 if(a==="focus-import"){sourceTab="other";activeResource=null;render();$("#import-section")?.scrollIntoView({behavior:"smooth"})}
 if(a==="suggest"){
   if(!draft.text.trim()){toast("请先输入参考文本");return}
   const d=await api("suggest",{text:draft.text});suggestions=d.matches;searched=true;draft.nodes=[...new Set([...draft.nodes,...suggestions.slice(0,2).map(x=>x.id)])];render();$("#import-section").scrollIntoView({behavior:"smooth"});
 }
 if(a==="save-resource"){
   if(saving)return;if(!draft.title.trim()||!draft.text.trim()||!draft.nodes.length){toast("请填写标题、文本并确认至少一个知识点");return}
   saving=true;render();try{let data=await api("resource",{title:draft.title,url:draft.url,text:draft.text,nodes:draft.nodes.join(",")});state=data.state;draft={title:"",url:"",text:"",nodes:[]};searched=false;suggestions=[];toast("参考资料与知识点已关联")}finally{saving=false;render()}
 }
 }catch(err){toast(err.message||"操作失败")}
});
document.addEventListener("change",e=>{
 if(e.target.id==="source-chapter"){sourceChapter=e.target.value;render()}
 if(layer==="filter"&&e.target.id.startsWith("draft-")){const k=e.target.id.slice(6);pendingFilter[k]=e.target.value;if(k==="group"){pendingFilter.node="";renderLayer()}}
 if(page==="paperRun"&&e.target.id==="paper-response"&&paperSession?.status==="active"){if(saveTimer){clearTimeout(saveTimer);saveTimer=null;}savePaper(position).catch(e=>toast(e.message))}

 if(e.target.id==="group-filter"){groupFilter=e.target.value;nodeFilter="";currentQ="";resetQuestion();render()}
 if(e.target.id==="node-filter"){nodeFilter=e.target.value;currentQ="";resetQuestion();render()}
 if(e.target.id==="paper-filter"){paperFilter=e.target.value;currentQ="";resetQuestion();render()}
 if(e.target.id==="kind-filter"){kindFilter=e.target.value;currentQ="";resetQuestion();render()}
 if(e.target.id==="question-file"&&e.target.files[0]){const f=e.target.files[0];if(f.size>900000){toast("文件过大");return}f.text().then(t=>{importText=t;$("#question-json").value=t})}
 if(e.target.dataset.nodeCheck)readDraft();
});
document.addEventListener("input",e=>{
 if(e.target.id==="paper-response"&&page==="paperRun"&&paperSession?.status==="active"){clearTimeout(saveTimer);saveTimer=setTimeout(()=>{saveTimer=null;savePaper(position).catch(e=>toast(e.message))},220)}

 if(e.target.id==="case-response")caseResponse=e.target.value;
 if(e.target.id==="node-search"){
  searchTerm=e.target.value;let pos=e.target.selectionStart;render();let input=$("#node-search");input.focus();input.setSelectionRange(pos,pos);
 }
 if(["source-title","source-url","source-body"].includes(e.target.id))readDraft();
});
(async()=>{try{state=await api("bootstrap");render()}catch(err){$("#page").innerHTML='<div class="card"><h2>连接失败</h2><p>'+esc(err.message)+'</p><p>请关闭应用后重新打开。</p></div>'}})();
