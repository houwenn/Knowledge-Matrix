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
const NAV=[["home","学习总览","home"],["map","知识地图","map"],["practice","专项练习","practice"],["papers","试卷中心","paper"],["sources","资料库","source"],["report","学习记录","report"]];
let state, page="home", selectedNode="sql-select", groupFilter="全部", nodeFilter="", practiceFilter="全部", currentQ="", selectedChoice=null, confidence="sure", result=null;
let paperFilter="", kindFilter="", caseResponse="", caseReference=null, activeResource=null, importText="", importAuthorized=false;
let draft={title:"",url:"",text:"",nodes:[]}, suggestions=[], searched=false, saving=false, searchTerm="";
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

function navigate(to){page=to;render();window.scrollTo({top:0,behavior:"instant"})}
function openNode(id){selectedNode=id;searchTerm="";navigate("map")}
function startPractice(id="",filter="全部",qid="",paper="",kind=""){nodeFilter=id;groupFilter="全部";practiceFilter=filter;paperFilter=paper;kindFilter=kind;currentQ=qid;resetQuestion();navigate("practice")}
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
 '<div class="muted-line">知识库 '+state.nodes.length+' 节点 · '+state.dataset.openChapters+' 章开放教材 · '+state.stats.total+' 道练习 · '+state.dataset.paperSources+' 份历年资料来源</div>';
}
function mapPage(){
 const search=searchTerm.toLowerCase();const listed=state.nodes.filter(n=>(n.name+" "+n.group+" "+n.description).toLowerCase().includes(search));
 const n=nodeBy(selectedNode)||state.nodes[0], predecessors=n.prerequisites.map(nodeBy), successors=state.nodes.filter(k=>k.prerequisites.includes(n.id)), qs=state.questions.filter(q=>q.nodeId===n.id), rs=state.resources.filter(r=>r.nodes.includes(n.id));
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
 let arr=state.questions.filter(q=>(!nodeFilter||q.nodeId===nodeFilter)&&(groupFilter==="全部"||nodeBy(q.nodeId).group===groupFilter)&&(!paperFilter||q.paper===paperFilter)&&(!kindFilter||q.kind===kindFilter));
 if(practiceFilter==="未做")arr=arr.filter(q=>!first(q.id)||q.id===currentQ&&result);
 if(practiceFilter==="错题")arr=arr.filter(q=>last(q.id)&&!last(q.id).correct||q.id===currentQ&&result);
 return arr;
}
function ensureQ(){const arr=filtered();if(!arr.some(q=>q.id===currentQ)){currentQ=arr[0]?.id||"";resetQuestion()}return arr}
function practice(){
 const arr=ensureQ();const q=qBy(currentQ), total=arr.length,index=arr.findIndex(q=>q.id===currentQ);
 const controls='<div class="filters">'+["全部","未做","错题"].map(k=>chip(k==="全部"?"全部题目":k, "practice-filter",practiceFilter===k,k)).join("")+'<select id="group-filter" aria-label="知识模块">'+["全部",...groups()].map(g=>'<option value="'+esc(g)+'" '+(g===groupFilter?"selected":"")+'>'+esc(g==="全部"?"所有知识模块":g)+'</option>').join("")+'</select><select id="node-filter" aria-label="知识点"><option value="">所有知识点</option>'+state.nodes.filter(n=>groupFilter==="全部"||n.group===groupFilter).map(n=>'<option value="'+n.id+'" '+(n.id===nodeFilter?"selected":"")+'>'+esc(n.name)+'</option>').join("")+'</select><select id="paper-filter" aria-label="试卷"><option value="">全部试卷</option>'+state.papers.map(p=>'<option value="'+esc(p.id)+'" '+(p.id===paperFilter?'selected':'')+'>'+esc(p.title)+'</option>').join('')+'</select><select id="kind-filter" aria-label="题型"><option value="">所有题型</option><option value="single" '+(kindFilter==='single'?'selected':'')+'>单项选择</option><option value="case" '+(kindFilter==='case'?'selected':'')+'>案例分析</option></select></div>';
 if(!q)return title("专项练习","按知识点练习")+controls+'<div class="card empty">'+icon("practice")+'<strong>当前筛选没有题目</strong><p>尝试切换题型筛选或知识点。</p>'+btn("显示全部题目","practice-start","primary")+'</div>';
 const n=nodeBy(q.nodeId), prev=first(q.id);
 let feedback="";
 if(result){
  const answer=q.kind==="case"?result.answerText:q.choices[result.answer], node= nodeBy(q.nodeId);
  const diagnostic= !result.correct ? node.prerequisites.map(nodeBy).filter(x=>x.score===null||x.score<70) : [];
  feedback='<div class="feedback '+(result.correct?"":"wrong")+'"><h3>'+ (q.kind==="case"?(result.correct?"自评掌握":"自评待巩固"):(result.correct?"回答正确":"回答错误")+' · 正确答案 '+String.fromCharCode(65+result.answer))+'</h3><p>'+esc(answer)+'</p><p style="margin-top:9px"><strong>解析：</strong>'+esc(result.explanation)+'</p><p style="margin-top:8px"><strong>知识状态：</strong>'+esc(node.name)+' · '+esc(node.status)+(node.score===null?"":"（"+node.score+"%）")+'。'+(state.attempts.filter(a=>a.qid===q.id).length>1?"复答，不新增独立证据。":"已记录首次作答。")+'</p>'+
  (diagnostic.length?'<p style="margin-top:8px">建议检查前置知识：</p><div class="dep-list">'+diagnostic.map(x=>btn("练习 "+x.name,"practice-start","small",x.id)).join("")+'</div>':"")+'</div>';
 }
 const options=q.kind==='case'?'<div class="form-field"><label for="case-response">我的作答</label><textarea id="case-response" rows="7" maxlength="12000" '+(result||caseReference?'readonly':'')+' placeholder="填写解题过程和答案">'+esc(result?.response??caseResponse)+'</textarea></div>':q.choices.map((opt,i)=>'<button class="option '+(result?i===result.answer?"right":i===selectedChoice&&!result.correct?"wrong":"":i===selectedChoice?"selected":"")+'" data-action="choose" data-value="'+i+'" '+(result||saving?"disabled":"")+'><span class="letter">'+String.fromCharCode(65+i)+'</span><span>'+esc(opt)+'</span></button>').join("");
 const qGrid=arr.map(x=>{const a=last(x.id);return '<button class="q-chip '+(a?a.correct?"done":"err":"")+' '+(x.id===q.id?"selected":"")+'" data-action="question" data-value="'+x.id+'" aria-label="'+x.id+'">'+esc(x.number.length>7?x.id.slice(-3):x.number)+'</button>'}).join("");
 return title("专项练习","按知识点筛选题目")+controls+
 '<div class="practice-layout"><section class="card practice-card"><div class="q-head"><span>第 '+(index+1)+' / '+total+' 题 · '+(q.kind==='case'?'案例分析':'单项选择')+'</span><span class="badge teal">'+esc(n.name)+'</span></div>'+ (prev&&!result?'<div class="notice amber">已练习 · 复答不计入首次测评</div>':"")+
 '<p class="stem">'+esc(q.stem)+'</p><div class="options">'+options+'</div>'+
 (result?feedback:caseReference?'<div class="feedback"><h3>参考答案</h3><p class="source-text">'+esc(caseReference.answerText)+'</p><p>'+esc(caseReference.explanation)+'</p><div class="dep-list">'+btn('掌握','case-grade','primary','1')+btn('待巩固','case-grade','','0')+'</div></div>':'<div class="confidence"><h3>答案确信度</h3><div class="filters">'+[["sure","很确定"],["unsure","不太确定"],["guess","猜测"]].map(([v,l])=>chip(l,"confidence",confidence===v,v)).join("")+'</div></div>')+
 '<div class="practice-actions">'+btn("所属知识点","node","small",n.id)+(result?btn(arr.length>1?"下一题":"继续其他练习","next-question","primary",q.id):q.kind==='case'?(caseReference?'':btn('对照参考答案','case-reference','primary')):'<button class="btn primary" data-action="submit" '+(selectedChoice===null||saving?"disabled":"")+'>'+(saving?"提交中…":"提交答案")+'</button>')+'</div></section>'+
 '<aside class="card"><div class="card-head"><h2>答题卡</h2><small>'+arr.filter(x=>first(x.id)).length+' / '+total+'</small></div><div class="q-grid">'+qGrid+'</div><div class="legend"><span><i></i>未做</span><span><i class="green"></i>答对</span><span><i class="red"></i>答错</span></div><div class="detail-sect"><h3>当前知识点</h3><p>'+esc(n.name)+' · '+esc(n.status)+'</p>'+bars(n.score)+'<p style="margin-top:9px">证据 '+n.evidence+' 条 / 可用 '+n.available+' 道</p></div><div class="detail-sect"><h3>题目来源</h3><p>'+esc(q.source)+'</p><p>'+esc(state.papers.find(p=>p.id===q.paper)?.title||"")+' · '+esc(q.number)+'</p>'+safeLink(q.sourceUrl,"原始来源")+'</div></aside></div>';
}
function papers(){
 const rows=state.papers.filter(p=>p.year>0);
 const cells=part=>part?'<div class="paper-cell"><div>'+badge(part.status)+'</div><small>'+part.count+' 道站内题'+(part.expectedCount?' · 来源记录 '+part.expectedCount+' 题':'')+'</small><div class="dep-list">'+(part.count?btn("开始练习","paper-practice","small primary",part.id):'')+safeLink(part.url,"原始试卷")+'</div></div>':'—';
 const years=[...new Set(rows.map(p=>p.year))].sort((a,b)=>b-a);
 return title("试卷中心","历年试卷与已入库练习",btn("导入试题","focus-question-import","primary"))+
 '<div class="grid stats">'+stat("已核实来源",state.dataset.paperSources,"近七年两科","paper")+stat("公开原题摘录",state.dataset.verbatimPastQuestions,"含回忆题; 第三方","check")+stat("考点改编",state.dataset.pastPaperAdapted,"按真实考点整理","target")+stat("可练习",state.stats.total,"含开放教材与考情练习","practice")+'</div>'+
 '<section class="card"><div class="card-head"><h2>2020—2026 历年资料</h2></div><p class="muted-line">站内题包含公开摘录、考点改编及考情练习，不等同于完整官方真题；点击原始试卷核对。</p><div class="table-wrap"><table class="data-table"><thead><tr><th>年份</th><th>综合知识</th><th>案例分析</th></tr></thead><tbody>'+years.map(y=>'<tr><td><strong>'+y+'</strong><small>'+(y===2020?'下半年':'上半年')+'</small></td><td>'+cells(rows.find(p=>p.year===y&&p.kind==='single'))+'</td><td>'+cells(rows.find(p=>p.year===y&&p.kind==='case'))+'</td></tr>').join('')+'</tbody></table></div></section>'+
 '<section class="card section"><div class="card-head"><h2>教材配套练习</h2>'+btn("开始练习","paper-practice","primary","book-core")+'</div><p>根据开放教材和已整理知识，训练 SQL、建模和关系理论。</p></section>'+
 '<section class="card section" id="question-import"><div class="card-head"><h2>试题批量导入</h2></div><p>导入有权使用的试题 JSON。每批 1–20 道；案例题支持参考答案与自评。</p><details class="info-details"><summary>格式示例与可选编号</summary><pre class="json-example">[{"paper":"2025-single","number":"1","nodeId":"rel-model","kind":"single","stem":"题干","choices":["A","B","C","D"],"answer":0,"explanation":"解析","sourceUrl":"https://..."}]</pre><p>案例题填写 kind:"case" 和 answerText，省略 choices/answer。answer 从 0 开始。知识编号可在知识地图查看。</p><p>试卷编号：'+state.papers.map(p=>esc(p.id)).join('、')+'</p></details><div class="form-field"><label for="question-file">选择 JSON 文件（可选）</label><input type="file" id="question-file" accept=".json,application/json"><label for="question-json">试题 JSON</label><textarea rows="8" id="question-json" maxlength="900000" placeholder="粘贴试题数组">'+esc(importText)+'</textarea></div><label class="check-label"><input type="checkbox" id="question-authorized" '+(importAuthorized?'checked':'')+'> 我确认有权导入这些资料，仅用于我的学习。</label><div class="dep-list">'+btn(saving?'导入中…':'导入试题','import-questions','primary')+'</div></section>';
}
function sources(){
 if(activeResource)return title(activeResource.title,"资料阅读",btn("返回资料库","close-resource",""))+'<section class="card reader"><div class="res-top">'+badge(activeResource.status)+safeLink(activeResource.url,"原文来源")+'</div><p class="muted-line">'+esc(activeResource.description)+'</p><p class="muted-line">'+esc(activeResource.license)+'</p><div class="reader-body">'+esc(activeResource.text)+'</div></section>';
 return title("资料库","指定教材目录、开放教材正文与个人资料",btn("添加资料","focus-import","primary"))+
 ''+
 '<div class="grid resource-grid">'+state.resources.map(r=>'<section class="card resource-card"><div class="res-top"><span class="type">'+esc(r.type)+'</span>'+badge(r.status)+'</div><h3>'+esc(r.title)+'</h3><p>'+esc(r.description)+'</p>'+(r.contentLength?'<div class="source-text">'+esc(r.excerpt)+(r.contentLength>140?'…':'')+'</div>':"")+(r.nodes.length?'<div class="dep-list">'+(r.nodes.length<=4?r.nodes.map(id=>btn(nodeBy(id).name,"node","small",id)).join(""):'<span class="badge teal">已关联 '+r.nodes.length+' 个节点</span>')+'</div>':"") + (r.contentLength?btn('阅读资料','read-resource','small primary',r.id):'')+safeLink(r.url)+'</section>').join("")+'</div>'+
 '<section class="card section" id="import-section"><div class="card-head"><h2>导入参考文本</h2><span class="badge teal">文本关联</span></div><div class="import-layout"><div><div class="form-field"><label for="source-title">资料标题</label><input id="source-title" maxlength="160" value="'+esc(draft.title)+'" placeholder="例如：我的数据库课程笔记"></div><div class="form-field"><label for="source-url">来源链接（选填）</label><input id="source-url" type="url" maxlength="1000" value="'+esc(draft.url)+'" placeholder="https://..."></div><div class="form-field"><label for="source-body">文本内容</label><textarea id="source-body" rows="6" maxlength="50000" placeholder="例如：LEFT JOIN 保留左表记录，未匹配的右表字段为 NULL。">'+esc(draft.text)+'</textarea><small>请使用有权导入的资料。</small></div>'+btn("生成关联建议","suggest","primary")+'</div><div><h3>候选知识节点</h3><p style="font-size:13px;margin:6px 0 12px">选择关联节点（支持多选）。</p>'+
 (searched?(suggestions.length?suggestions.map(x=>'<div class="suggestion"><strong>'+esc(x.name)+'</strong> · 命中 '+esc(x.hits.join("、"))+'</div>').join(""):'<div class="notice amber">未匹配到知识点，请手动选择。</div>'):"")+
 '<div class="import-choices">'+state.nodes.map(n=>'<label class="check-label"><input type="checkbox" data-node-check="'+n.id+'" '+(draft.nodes.includes(n.id)?"checked":"")+'> '+esc(n.name)+'</label>').join("")+'</div>'+btn(saving?"保存中…":"确认并保存关联","save-resource","primary")+'</div></div></section>';
}
function report(){
 let attempted=state.attempts.slice().reverse();
 return title("学习记录","答题历史与知识测评记录",btn("继续练习","practice-start","primary"))+
 '<div class="grid stats">'+stat("累计作答",state.stats.attempts,"包含复答","practice")+stat("不同题目",state.stats.answered,"独立作答","target")+stat("整体正确率",state.stats.accuracy===null?"—":state.stats.accuracy+"<span>%</span>","含案例自评","check")+stat("初步掌握",state.stats.mastered,"初步测评结果","map")+'</div>'+
 '<section class="card"><div class="card-head"><h2>答题历史</h2><span class="badge">'+attempted.length+' 条记录</span></div>'+(attempted.length?'<div class="table-wrap"><table class="data-table"><thead><tr><th>时间</th><th>题目 / 知识点</th><th>作答结果</th><th>确信度</th><th>证据类型</th><th>操作</th></tr></thead><tbody>'+attempted.map(a=>'<tr><td>'+date(a.time)+'</td><td><strong>'+a.qid+'</strong><small>'+esc(nodeBy(a.nodeId).name)+'</small></td><td>'+badge(qBy(a.qid)?.kind==='case'?(a.correct?'自评掌握':'自评待巩固'):(a.correct?'正确':'错误'))+'</td><td>'+{"sure":"很确定","unsure":"不太确定","guess":"猜测"}[a.confidence]+'</td><td>'+(first(a.qid)===a?"首次":"复答")+'</td><td>'+btn("重新练习","specific-q","small",a.qid)+'</td></tr>').join("")+'</tbody></table></div>':'<div class="empty">'+icon("report")+'<strong>还没有学习记录</strong><p>暂无答题记录。</p></div>')+'</section>'+
 '<details class="info-details"><summary>掌握度计算规则</summary><p>首次答对按确信度计 100 / 70 / 40 分，答错计 0。至少两道不同题确信答对才标记初步掌握；复答不新增独立证据。案例分析按用户自评计入；未校准难度或遗忘模型。</p></details>';
}
function render(){
 $("#nav").innerHTML=NAV.map(([id,label,k])=>'<button class="nav-btn '+(page===id?"active":"")+'" data-action="nav" data-value="'+id+'" '+(page===id?'aria-current="page"':'')+'>'+icon(k)+esc(label)+'</button>').join("");
 $("#mode").textContent=state.mode;
 $("#breadcrumb").textContent=NAV.find(n=>n[0]===page)[1];
 $("#page").innerHTML=({home,map:mapPage,practice,papers,sources,report})[page]();
}
function readDraft(){if(page==="sources"&&$("#source-title")){draft.title=$("#source-title").value;draft.url=$("#source-url").value;draft.text=$("#source-body").value;draft.nodes=[...document.querySelectorAll("[data-node-check]:checked")].map(el=>el.dataset.nodeCheck)}}
document.addEventListener("click",async e=>{
 const el=e.target.closest("[data-action]");if(!el||!state||el.disabled)return;let a=el.dataset.action,v=el.dataset.value||"";
 if(page==="sources")readDraft();if(page==="practice")readCase();if(page==="papers"){importText=$("#question-json")?.value??importText;importAuthorized=$("#question-authorized")?.checked??importAuthorized;}
 try{
 if(a==="nav"){activeResource=null;navigate(v)}
 if(a==="node")openNode(v);
 if(a==="practice-start")startPractice(v);
 if(a==="paper-practice")startPractice("","全部","",v);
 if(a==="read-resource"){activeResource=await api("resource-detail?id="+encodeURIComponent(v));navigate("sources");}
 if(a==="close-resource"){activeResource=null;render();}
 if(a==="focus-question-import")$("#question-import").scrollIntoView({behavior:"smooth"});
 if(a==="import-questions"){if(saving)return;if(!importAuthorized){toast("请先确认有权导入");return}let data;try{data=JSON.parse(importText)}catch{toast("JSON 格式错误");return}saving=true;render();try{const d=await api("import-questions",{data:JSON.stringify(data),authorized:"true"});state=d.state;importText="";importAuthorized=false;toast("试题导入完成")}finally{saving=false;render()}}
 if(a==="practice-unseen")startPractice(v,"未做");
 if(a==="specific-q")startPractice(qBy(v).nodeId,"全部",v);
 if(a==="practice-filter"){practiceFilter=v;currentQ="";resetQuestion();render()}
 if(a==="question"){currentQ=v;resetQuestion();render()}
 if(a==="choose"){selectedChoice=Number(v);render()}
 if(a==="confidence"){confidence=v;render()}
 if(a==="submit"){
   if(saving||selectedChoice===null)return;
   const params={qid:currentQ,choice:selectedChoice,confidence,requestId:requestId()};saving=true;render();
   try{const d=await api("attempt",params);state=d.state;result=d.result;toast("答题记录已保存")}
   finally{saving=false;render()}
 }
 if(a==="case-reference"){if(!caseResponse.trim()){toast("请先填写作答");return}caseReference=await api("case-reference",{qid:currentQ,response:caseResponse});render();}
 if(a==="case-grade"){if(saving||!caseReference)return;saving=true;render();try{const d=await api("attempt",{qid:currentQ,choice:v,response:caseResponse,confidence,requestId:requestId()});state=d.state;result=d.result;toast("自评已保存")}finally{saving=false;render()}}
 if(a==="next-question"){
   const arr=filtered(), idx=arr.findIndex(q=>q.id===currentQ);const next=arr[(idx+1)%arr.length];
   if(arr.length===1){startPractice()}
   else{currentQ=next?.id||"";resetQuestion();render();window.scrollTo({top:0,behavior:"instant"})}
 }
 if(a==="focus-import")$("#import-section")?.scrollIntoView({behavior:"smooth"});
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
 if(e.target.id==="group-filter"){groupFilter=e.target.value;nodeFilter="";currentQ="";resetQuestion();render()}
 if(e.target.id==="node-filter"){nodeFilter=e.target.value;currentQ="";resetQuestion();render()}
 if(e.target.id==="paper-filter"){paperFilter=e.target.value;currentQ="";resetQuestion();render()}
 if(e.target.id==="kind-filter"){kindFilter=e.target.value;currentQ="";resetQuestion();render()}
 if(e.target.id==="question-file"&&e.target.files[0]){const f=e.target.files[0];if(f.size>900000){toast("文件过大");return}f.text().then(t=>{importText=t;$("#question-json").value=t})}
 if(e.target.dataset.nodeCheck)readDraft();
});
document.addEventListener("input",e=>{
 if(e.target.id==="case-response")caseResponse=e.target.value;
 if(e.target.id==="node-search"){
  searchTerm=e.target.value;let pos=e.target.selectionStart;render();let input=$("#node-search");input.focus();input.setSelectionRange(pos,pos);
 }
 if(["source-title","source-url","source-body"].includes(e.target.id))readDraft();
});
(async()=>{try{state=await api("bootstrap");render()}catch(err){$("#page").innerHTML='<div class="card"><h2>连接失败</h2><p>'+esc(err.message)+'</p><p>请关闭应用后重新打开。</p></div>'}})();
