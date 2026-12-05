package com.houwenn.knowledgematrix;

import java.net.URI;
import java.nio.charset.StandardCharsets;
import java.time.Instant;
import java.util.*;
import java.security.MessageDigest;
import java.util.stream.Collectors;

/** Platform-neutral knowledge engine, with an injected SQL adapter. */
public final class KnowledgeEngine {
 public interface Database {
  List<Map<String,Object>> rows(String sql,Object... values) throws Exception;
  void exec(String sql,Object... values) throws Exception;
  void atomic(Throwing task) throws Exception;
 }
 public interface Throwing { void run() throws Exception; }
 private final Database db;
 private static final String OWNER="local-user";
 private boolean migrated=false;
 public KnowledgeEngine(Database db){this.db=Objects.requireNonNull(db);}
 static Map<String,Object> map(Object...p){Map<String,Object>m=new LinkedHashMap<>();for(int i=0;i<p.length;i+=2)m.put((String)p[i],p[i+1]);return m;}
 static String s(Object x){return x==null?"":String.valueOf(x);}
 static int n(Object x){double d = Double.parseDouble(s(x)); if (!Double.isFinite(d) || d != Math.rint(d) || d < Integer.MIN_VALUE || d > Integer.MAX_VALUE) throw new IllegalArgumentException("整数格式无效"); return (int)d;}
 static boolean b(Object x){return Boolean.TRUE.equals(x)||"true".equals(s(x))||"1".equals(s(x));}
 static String json(Object o){
  if(o==null)return "null"; if(o instanceof String x){StringBuilder r=new StringBuilder("\"");for(char c:x.toCharArray())switch(c){case '\\'->r.append("\\\\");case '"'->r.append("\\\"");case '\n'->r.append("\\n");case '\r'->r.append("\\r");case '\t'->r.append("\\t");default->{if(c<32)r.append(String.format("\\u%04x",(int)c));else r.append(c);}}return r.append('"').toString();}
  if(o instanceof Number||o instanceof Boolean)return s(o);
  if(o instanceof Map<?,?>m)return m.entrySet().stream().map(e->json(s(e.getKey()))+":"+json(e.getValue())).collect(Collectors.joining(",","{","}"));
  if(o instanceof Collection<?>l)return l.stream().map(KnowledgeEngine::json).collect(Collectors.joining(",","[","]"));
  throw new IllegalArgumentException("Unsupported JSON");
 }
 static class Json {
  final String x;int i;Json(String x){this.x=x;}
  void ws(){while(i<x.length()&&Character.isWhitespace(x.charAt(i)))i++;}
  char c(){ws();return i<x.length()?x.charAt(i):'\0';}
  void expect(char v){if(c()!=v)throw new IllegalArgumentException("JSON 格式无效");i++;}
  Object parse(){Object v=val();ws();if(i!=x.length())throw new IllegalArgumentException("JSON 尾部无效");return v;}
  Object val(){char c=c();if(c=='"')return str();if(c=='['){i++;List<Object> l=new ArrayList<>();if(c()!=']'){do{l.add(val());if(c()!=',')break;i++;}while(true);}expect(']');return l;}if(c=='{'){i++;Map<String,Object>m=new LinkedHashMap<>();if(c()!='}'){do{String k=str();expect(':');m.put(k,val());if(c()!=',')break;i++;}while(true);}expect('}');return m;}if(x.startsWith("true",i)){i+=4;return true;}if(x.startsWith("false",i)){i+=5;return false;}if(x.startsWith("null",i)){i+=4;return null;}int st=i;while(i<x.length()&&"-0123456789.eE+".indexOf(x.charAt(i))>=0)i++;if(i==st)throw new IllegalArgumentException("JSON 值无效");String v=x.substring(st,i);if(v.matches("-?\\d+"))return Long.parseLong(v);return Double.parseDouble(v);}
  String str(){expect('"');StringBuilder r=new StringBuilder();while(i<x.length()){char t=x.charAt(i++);if(t=='"')return r.toString();if(t=='\\'){if(i>=x.length())throw new IllegalArgumentException("JSON 转义错误");t=x.charAt(i++);switch(t){case 'n'->r.append('\n');case 'r'->r.append('\r');case 't'->r.append('\t');case 'b'->r.append('\b');case 'f'->r.append('\f');case 'u'->{if(i+4>x.length())throw new IllegalArgumentException("JSON Unicode 错误");r.append((char)Integer.parseInt(x.substring(i,i+4),16));i+=4;}case '"','\\','/'->r.append(t);default->throw new IllegalArgumentException("JSON 转义错误");}}else r.append(t);}throw new IllegalArgumentException("JSON 字符串未结束");}
 }

 List<Map<String,Object>> rows(String sql,Object...v)throws Exception{return db.rows(sql,v);}
 Map<String,Object> row(String sql,Object...v)throws Exception{List<Map<String,Object>> l=rows(sql,v);return l.isEmpty()?null:l.get(0);}
 void exec(String sql,Object...v)throws Exception{db.exec(sql,v);}
 void atomic(Throwing task)throws Exception{db.atomic(task);}
 static String digest(String x)throws Exception {
  StringBuilder out=new StringBuilder(); for(byte v:MessageDigest.getInstance("SHA-256").digest(x.getBytes(StandardCharsets.UTF_8)))out.append(String.format(Locale.ROOT,"%02x",v&255));
  return out.substring(0,32);
 }
 static Map<String,Object> response(int code,Object data){return map("status",code,"data",data);}
 String get(Map<String,Object>m,String k){return s(m.get(k));}
 String field(Map<String,?>m,String k,int max,boolean required){String v=s(m.get(k)).trim();if((required&&v.trim().isEmpty())||v.length()>max)throw new IllegalArgumentException(k+" 为空或过长");return v;}
 String url(String x){if(x.trim().isEmpty())return "";try{URI u=URI.create(x);if(!Arrays.asList("http","https").contains(u.getScheme())||u.getHost()==null||u.getUserInfo()!=null)throw new Exception();return x;}catch(Exception e){throw new IllegalArgumentException("来源须为 HTTP(S) 链接");}}
 List<String> list(Object o){if(!(o instanceof List<?>l))throw new IllegalArgumentException("数组格式错误");return l.stream().map(KnowledgeEngine::s).collect(Collectors.toList());}
 Map<String,Object> question(String id)throws Exception{var q=row("SELECT * FROM questions WHERE id=? AND (owner_id='' OR owner_id=?)",id,OWNER);if(q==null)throw new IllegalArgumentException("题目不存在");return q;}
 List<Map<String,Object>> questions()throws Exception{
  var qs=rows("SELECT id,paper_id,node_id,number,kind,stem,source,source_url FROM questions WHERE owner_id='' OR owner_id=? ORDER BY paper_id,id",OWNER);var cs=rows("SELECT * FROM choices ORDER BY position");
  List<Map<String,Object>> out=new ArrayList<>();
  for(var q:qs){var choices=cs.stream().filter(c->get(c,"question_id").equals(get(q,"id"))).map(c->c.get("text")).collect(Collectors.toList());out.add(map("id",q.get("id"),"nodeId",q.get("node_id"),"paper",q.get("paper_id"),"number",q.get("number"),"kind",q.get("kind"),"stem",q.get("stem"),"source",q.get("source"),"sourceUrl",q.get("source_url"),"choices",choices));}return out;
 }
 // Idempotent additive migration: existing v1.0 learning data is never replaced.
 void migrate() throws Exception {
  if(migrated)return;
  exec("CREATE TABLE IF NOT EXISTS paper_sessions (id TEXT PRIMARY KEY, owner_id TEXT NOT NULL, paper_id TEXT NOT NULL REFERENCES papers(id), mode TEXT NOT NULL, status TEXT NOT NULL DEFAULT 'active', created_at TEXT NOT NULL, updated_at TEXT NOT NULL, submitted_at TEXT NOT NULL DEFAULT '', current_position INTEGER NOT NULL DEFAULT 0)");
  exec("CREATE TABLE IF NOT EXISTS paper_session_items (session_id TEXT NOT NULL REFERENCES paper_sessions(id), question_id TEXT NOT NULL REFERENCES questions(id), position INTEGER NOT NULL, choice INTEGER, response TEXT NOT NULL DEFAULT '', self_grade INTEGER, PRIMARY KEY(session_id,question_id), UNIQUE(session_id,position))");
  exec("CREATE INDEX IF NOT EXISTS paper_sessions_owner ON paper_sessions(owner_id,paper_id,updated_at)");
  TextbookV12.apply(this);
  migrated=true;
 }
 boolean original(Map<String,Object> q){String x=get(q,"source");return x.startsWith("公开真题摘录")||x.startsWith("个人原卷导入");}
 boolean recall(Map<String,Object> q){String x=get(q,"source");return x.startsWith("公开回忆题摘录")||x.startsWith("个人回忆卷导入");}
 int ordinal(Map<String,Object> q){try{int v=Integer.parseInt(get(q,"number"));return v>0?v:Integer.MAX_VALUE;}catch(Exception e){return Integer.MAX_VALUE;}}
 int expected(Map<String,Object> p){return "case".equals(get(p,"kind"))?5:75;}
 List<Map<String,Object>> paperQuestions(Map<String,Object> p,List<Map<String,Object>> qs,boolean practice){
  String pid=get(p,"id");var candidates=qs.stream().filter(q->pid.equals(get(q,"paper"))&&(practice||original(q)||recall(q))).collect(Collectors.toList());
  // Original order, one version per numbered item. Prefer original over recollection, user-supplied over excerpts.
  candidates.sort(Comparator.comparingInt(this::ordinal).thenComparingInt(q->original(q)?(get(q,"source").startsWith("个人")?0:1):recall(q)?2:3).thenComparing(q->get(q,"id")));
  if(practice)return candidates;
  var out=new ArrayList<Map<String,Object>>();var nums=new HashSet<Integer>();
  for(var q:candidates){int i=ordinal(q);if(i==Integer.MAX_VALUE||nums.add(i))out.add(q);}
  var numbered=out.stream().filter(q->ordinal(q)!=Integer.MAX_VALUE).collect(Collectors.toList());
  return numberedComplete(p,numbered)?numbered:out;
 }
 boolean numberedComplete(Map<String,Object> p,List<Map<String,Object>> qs){
  if(n(p.get("year"))<=0||qs.size()!=expected(p))return false;
  for(int i=0;i<qs.size();i++)if(ordinal(qs.get(i))!=i+1||!get(qs.get(i),"kind").equals(get(p,"kind")))return false;
  return true;
 }
 boolean complete(Map<String,Object> p,List<Map<String,Object>> qs){return numberedComplete(p,qs)&&qs.stream().allMatch(this::original);}
 Map<String,Object> ownedSession(String sid)throws Exception{
  var r=row("SELECT * FROM paper_sessions WHERE id=? AND owner_id=?",sid,OWNER);
  if(r==null)throw new IllegalArgumentException("练习记录不存在");return r;
 }
 List<Map<String,Object>> sessionItems(String sid)throws Exception{return rows("SELECT si.*,q.kind,q.number,q.answer,q.answer_text,q.explanation,q.node_id,q.stem,q.source FROM paper_session_items si JOIN questions q ON q.id=si.question_id WHERE si.session_id=? ORDER BY si.position",sid);}
 Map<String,Object> sessionView(String sid)throws Exception{
  var ses=ownedSession(sid);boolean finished="submitted".equals(get(ses,"status"));var items=sessionItems(sid);int answered=0,correct=0,objective=0,caseTotal=0,graded=0,caseMastered=0;
  var out=new ArrayList<Map<String,Object>>();
  for(var i:items){boolean single="single".equals(get(i,"kind")),done=single?i.get("choice")!=null:!get(i,"response").trim().isEmpty();if(done)answered++;
   if(single){objective++;if(done&&n(i.get("choice"))==n(i.get("answer")))correct++;}else{caseTotal++;if(i.get("self_grade")!=null){graded++;if(n(i.get("self_grade"))==1)caseMastered++;}}
   var q=map("qid",i.get("question_id"),"position",i.get("position"),"choice",i.get("choice"),"response",i.get("response"),"answered",done,"selfGrade",i.get("self_grade"));
   if(finished){q.put("answer",i.get("answer"));q.put("answerText",i.get("answer_text"));q.put("explanation",i.get("explanation"));if(single){q.put("correct",Boolean.valueOf(done&&n(i.get("choice"))==n(i.get("answer"))));}else{q.put("correct",i.get("self_grade")==null?null:Boolean.valueOf(n(i.get("self_grade"))==1));}}
   out.add(q);
  }
  return map("id",sid,"paperId",ses.get("paper_id"),"mode",ses.get("mode"),"status",ses.get("status"),"started",ses.get("created_at"),"submitted",ses.get("submitted_at"),"position",ses.get("current_position"),"total",items.size(),"answered",answered,"items",out,"objective",objective,"caseTotal",caseTotal,"correct",finished?correct:null,"graded",finished?graded:null,"caseMastered",finished?caseMastered:null);
 }
 void activeSession(Map<String,Object> ses){if(!"active".equals(get(ses,"status")))throw new IllegalArgumentException("试卷已交卷");}
 String textInput(Map<String,?> f,String k,int max){String v=s(f.get(k));if(v.length()>max)throw new IllegalArgumentException("文本过长");return v;}
 void recordPaperAttempt(String sid,Map<String,Object> q,int choice,String answer,boolean correct)throws Exception{
  exec("INSERT OR IGNORE INTO attempts VALUES (?,?,?,?,?,?,?,?,?)",UUID.randomUUID().toString(),OWNER,q.get("question_id"),choice,answer,"unsure",correct?1:0,Instant.now().toString(),"paper:"+sid+":"+q.get("question_id"));
 }
 Map<String,Object> bootstrap()throws Exception{
  migrate();
  var qs=questions();var ats=rows("SELECT a.question_id AS qid,a.choice,a.response,a.confidence,a.correct,a.created_at AS time,q.node_id AS nodeId,q.answer,q.answer_text AS answerText,q.explanation FROM attempts a JOIN questions q ON q.id=a.question_id WHERE a.owner_id=? ORDER BY a.created_at,a.rowid",OWNER);ats.forEach(a->a.put("correct",n(a.get("correct"))==1));
  var edges=rows("SELECT * FROM prerequisites");var rs=rows("SELECT id,type,title,url,status,description,substr(text,1,140) AS excerpt,length(text) AS contentLength,license FROM resources WHERE owner_id='' OR owner_id=? ORDER BY rowid",OWNER);var rns=rows("SELECT * FROM resource_nodes");
  for(var r:rs){r.put("text","");r.put("nodes",rns.stream().filter(e->get(e,"resource_id").equals(get(r,"id"))).map(e->e.get("node_id")).collect(Collectors.toList()));}
  var ps=rows("SELECT * FROM papers ORDER BY year DESC,section,id");for(var p:ps){
   p.put("sourceCount",p.remove("expected_count"));p.put("count",qs.stream().filter(q->get(q,"paper").equals(get(p,"id"))).count());
   boolean practice=n(p.get("year"))==0;var items=paperQuestions(p,qs,practice);
   p.put("expectedCount",practice?items.size():expected(p));p.put("originalCount",items.stream().filter(this::original).count());p.put("recallCount",items.stream().filter(this::recall).count());
   p.put("availableCount",items.size());p.put("complete",complete(p,items));p.put("numberedComplete",numberedComplete(p,items));p.put("practice",practice);
   var active=row("SELECT id FROM paper_sessions WHERE owner_id=? AND paper_id=? AND status='active' ORDER BY updated_at DESC LIMIT 1",OWNER,p.get("id"));
   if(active!=null){var v=sessionView(get(active,"id"));p.put("activeSession",map("id",v.get("id"),"answered",v.get("answered"),"total",v.get("total")));}
   var recent=row("SELECT id FROM paper_sessions WHERE owner_id=? AND paper_id=? AND status='submitted' ORDER BY submitted_at DESC LIMIT 1",OWNER,p.get("id"));
   if(recent!=null){var v=sessionView(get(recent,"id"));p.put("lastSession",map("id",v.get("id"),"answered",v.get("answered"),"total",v.get("total"),"correct",v.get("correct"),"objective",v.get("objective"),"submitted",v.get("submitted")));}
  }
  List<Map<String,Object>> nodes=new ArrayList<>();
  for(var node:rows("SELECT k.*,m.name AS module_name FROM knowledge_nodes k JOIN modules m ON k.module_id=m.id ORDER BY m.sort,k.sort")){
   String id=get(node,"id");var avail=qs.stream().filter(q->get(q,"nodeId").equals(id)).collect(Collectors.toList());var all=ats.stream().filter(a->get(a,"nodeId").equals(id)).collect(Collectors.toList());
   Map<String,Map<String,Object>> first=new LinkedHashMap<>();all.forEach(a->first.putIfAbsent(get(a,"qid"),a));
   int sum=0,secure=0,correct=0;for(var a:first.values())if(b(a.get("correct"))){int score=switch(get(a,"confidence")){case "sure"->100;case "unsure"->70;default->40;};sum+=score;correct++;if(score==100)secure++;}
   Integer score=first.isEmpty()?null:Math.round((float)sum/first.size());String status=score==null?"未测评":secure>=2&&score>=80?"初步掌握":score>=70?"待验证":score>=45?"待巩固":"薄弱";
   nodes.add(map("id",id,"group",node.get("module_name"),"name",node.get("name"),"description",node.get("description"),"keywords",new Json(get(node,"keywords")).parse(),"prerequisites",edges.stream().filter(e->get(e,"node_id").equals(id)).map(e->e.get("prerequisite_id")).collect(Collectors.toList()),"score",score,"status",status,"evidence",first.size(),"available",avail.size(),"correct",correct,"attemptCount",all.size()));
  }
  var stats=map("answered",ats.stream().map(a->a.get("qid")).distinct().count(),"total",qs.size(),"attempts",ats.size(),"accuracy",ats.isEmpty()?null:Math.round(100f*ats.stream().filter(a->b(a.get("correct"))).count()/ats.size()),"measured",nodes.stream().filter(x->x.get("score")!=null).count(),"mastered",nodes.stream().filter(x->get(x,"status").equals("初步掌握")).count(),"papers",ps.size(),"resources",rs.size());
  return map("exam","软考 · 数据库系统工程师","mode","Android · 离线数据库","version","1.2","nodes",nodes,"questions",qs,"resources",rs,"papers",ps,"attempts",ats,"stats",stats,"dataset",new Json(get(row("SELECT value FROM dataset_metadata WHERE key='summary'"),"value")).parse());
 }
 @SuppressWarnings("unchecked")
 public synchronized String invoke(String path,String payload){
  try{
   if(path==null||path.length()>300||payload==null||payload.length()>1000000)throw new IllegalArgumentException("提交内容无效或过大");
   Map<String,?> input=(Map<String,?>)new Json(payload).parse();
   return json(dispatch(path,input));
  }catch(IllegalArgumentException|ClassCastException|NullPointerException e){return json(response(400,map("error",s(e.getMessage()).trim().isEmpty()?"输入格式无效":e.getMessage())));}
  catch(Exception e){System.err.println("KnowledgeEngine error: "+e);return json(response(500,map("error","数据库操作失败")));}
 }
 @SuppressWarnings("unchecked")
 Map<String,Object> dispatch(String route,Map<String,?> f)throws Exception {
   migrate();
   String path="/api/"+route;
   if(path.equals("/api/bootstrap"))return response(200,bootstrap());
   if(path.equals("/api/health"))return response(200,map("ok",true,"database","Android SQLite","version","1.2"));
   if(path.startsWith("/api/resource-detail?id=")){
    String id=java.net.URLDecoder.decode(path.substring("/api/resource-detail?id=".length()),"UTF-8");
    var r=row("SELECT id,title,type,text,url,license,status,description FROM resources WHERE id=? AND (owner_id='' OR owner_id=?)",id,OWNER);
    return response(r==null?404:200,r==null?map("error","资料不存在"):r);
   }
  switch(path){
   case "/api/attempt"->{
    var q=question(field(f,"qid",100,true));String conf=field(f,"confidence",12,true);if(!Arrays.asList("sure","unsure","guess").contains(conf))throw new IllegalArgumentException("确信度不合法");
    int choice=n(f.get("choice"));String response="";boolean correct;
    if(get(q,"kind").equals("case")){if(choice<0||choice>1)throw new IllegalArgumentException("请自评");response=field(f,"response",12000,true);correct=choice==1;}else{int count=n(row("SELECT COUNT(*) n FROM choices WHERE question_id=?",q.get("id")).get("n"));if(choice<0||choice>=count)throw new IllegalArgumentException("选项无效");correct=choice==n(q.get("answer"));}
    String rid=field(f,"requestId",100,false);if(rid.isEmpty())rid=UUID.randomUUID().toString();
    exec("INSERT OR IGNORE INTO attempts VALUES (?,?,?,?,?,?,?,?,?)",UUID.randomUUID().toString(),OWNER,q.get("id"),choice,response,conf,correct?1:0,Instant.now().toString(),rid);
    var a=row("SELECT a.question_id AS qid,a.choice,a.response,a.confidence,a.correct,a.created_at AS time,q.node_id AS nodeId,q.answer,q.answer_text AS answerText,q.explanation FROM attempts a JOIN questions q ON a.question_id=q.id WHERE a.owner_id=? AND a.request_id=?",OWNER,rid);a.put("correct",n(a.get("correct"))==1);return response(200,map("result",a,"state",bootstrap()));
   }
   case "/api/case-reference"->{var q=question(field(f,"qid",100,true));if(!get(q,"kind").equals("case"))throw new IllegalArgumentException("非案例题");field(f,"response",12000,true);return response(200,map("answerText",q.get("answer_text"),"explanation",q.get("explanation")));}
   case "/api/suggest"->{String t=field(f,"text",50000,true).toLowerCase(Locale.ROOT);var matches=new ArrayList<Map<String,Object>>();for(var node:rows("SELECT n.*,m.name AS module_name FROM knowledge_nodes n JOIN modules m ON n.module_id=m.id")){List<String> hits=list(new Json(get(node,"keywords")).parse()).stream().filter(k->t.contains(k.toLowerCase(Locale.ROOT))).collect(Collectors.toList());if(!hits.isEmpty())matches.add(map("id",node.get("id"),"name",node.get("name"),"group",node.get("module_name"),"hits",hits));}matches.sort((a,c)->Integer.compare(((List<?>)c.get("hits")).size(),((List<?>)a.get("hits")).size()));return response(200,map("matches",matches.stream().limit(8).collect(Collectors.toList()),"method","关键词关联，需确认"));}
   case "/api/resource"->{String text=field(f,"text",50000,true),title=field(f,"title",160,true),link=url(field(f,"url",1000,false));var ids=Arrays.stream(field(f,"nodes",4000,true).split(",")).distinct().collect(Collectors.toList());for(String id:ids)if(row("SELECT id FROM knowledge_nodes WHERE id=?",id)==null)throw new IllegalArgumentException("知识点无效");String id=UUID.randomUUID().toString();atomic(()->{exec("INSERT INTO resources VALUES (?,?,?,?,?,?,?,?,?,?)",id,OWNER,"个人资料",title,link,"已导入","用户确认关联；权限及来源自核",text,"个人授权资料",Instant.now().toString());for(String node:ids)exec("INSERT INTO resource_nodes VALUES (?,?)",id,node);});return response(200,map("state",bootstrap()));}
   case "/api/paper-start"->{
    String pid=field(f,"paperId",100,true);var p=row("SELECT * FROM papers WHERE id=?",pid);if(p==null)throw new IllegalArgumentException("试卷不存在");
    boolean practice=n(p.get("year"))==0;var qs=paperQuestions(p,questions(),practice);if(qs.isEmpty())throw new IllegalArgumentException("尚无可用原题");
    String mode=practice?"practice":complete(p,qs)?"complete":numberedComplete(p,qs)?"recall":"partial";if("partial".equals(mode)&&!b(f.get("allowPartial")))throw new IllegalArgumentException("这不是完整原卷，请选择原题片段练习");
    var existing=row("SELECT id FROM paper_sessions WHERE owner_id=? AND paper_id=? AND status='active' ORDER BY updated_at DESC LIMIT 1",OWNER,pid);
    if(existing!=null)return response(200,map("session",sessionView(get(existing,"id")),"state",bootstrap()));
    String sid=UUID.randomUUID().toString(),now=Instant.now().toString();
    atomic(()->{exec("INSERT INTO paper_sessions(id,owner_id,paper_id,mode,status,created_at,updated_at) VALUES (?,?,?,?,?,?,?)",sid,OWNER,pid,mode,"active",now,now);int pos=0;for(var q:qs)exec("INSERT INTO paper_session_items(session_id,question_id,position) VALUES (?,?,?)",sid,q.get("id"),pos++);});
    return response(200,map("session",sessionView(sid),"state",bootstrap()));
   }
   case "/api/paper-get"->{return response(200,map("session",sessionView(field(f,"sessionId",100,true))));}
   case "/api/paper-save"->{
    String sid=field(f,"sessionId",100,true);var ses=ownedSession(sid);activeSession(ses);
    String qid=field(f,"qid",100,true);var item=row("SELECT si.*,q.kind FROM paper_session_items si JOIN questions q ON q.id=si.question_id WHERE si.session_id=? AND si.question_id=?",sid,qid);
    if(item==null)throw new IllegalArgumentException("题目不属于本次试卷");int pos=n(f.get("position"));int total=n(row("SELECT COUNT(*) n FROM paper_session_items WHERE session_id=?",sid).get("n"));if(pos<0||pos>=total)throw new IllegalArgumentException("题号无效");
    if(f.containsKey("choice")&&"single".equals(get(item,"kind"))){Integer choice=f.get("choice")==null?null:n(f.get("choice"));int count=n(row("SELECT COUNT(*) n FROM choices WHERE question_id=?",qid).get("n"));if(choice!=null&&(choice<0||choice>=count))throw new IllegalArgumentException("选项无效");exec("UPDATE paper_session_items SET choice=? WHERE session_id=? AND question_id=?",choice,sid,qid);}
    if(f.containsKey("response")&&"case".equals(get(item,"kind")))exec("UPDATE paper_session_items SET response=? WHERE session_id=? AND question_id=?",textInput(f,"response",12000),sid,qid);
    exec("UPDATE paper_sessions SET current_position=?,updated_at=? WHERE id=?",pos,Instant.now().toString(),sid);
    return response(200,map("session",sessionView(sid)));
   }
   case "/api/paper-submit"->{
    String sid=field(f,"sessionId",100,true);var ses=ownedSession(sid);if("active".equals(get(ses,"status"))){
     atomic(()->{for(var q:sessionItems(sid))if("single".equals(get(q,"kind"))&&q.get("choice")!=null){int choice=n(q.get("choice"));recordPaperAttempt(sid,q,choice,"",choice==n(q.get("answer")));}String now=Instant.now().toString();exec("UPDATE paper_sessions SET status='submitted',submitted_at=?,updated_at=? WHERE id=?",now,now,sid);});
    }return response(200,map("session",sessionView(sid),"state",bootstrap()));
   }
   case "/api/paper-grade"->{
    String sid=field(f,"sessionId",100,true),qid=field(f,"qid",100,true);var ses=ownedSession(sid);
    if(!"submitted".equals(get(ses,"status")))throw new IllegalArgumentException("请先交卷");int grade=n(f.get("grade"));if(grade!=0&&grade!=1)throw new IllegalArgumentException("自评无效");
    var q=row("SELECT si.*,q.kind FROM paper_session_items si JOIN questions q ON q.id=si.question_id WHERE si.session_id=? AND si.question_id=?",sid,qid);
    if(q==null||!"case".equals(get(q,"kind"))||get(q,"response").trim().isEmpty())throw new IllegalArgumentException("只能对已作答案例题自评");
    if(q.get("self_grade")==null)atomic(()->{exec("UPDATE paper_session_items SET self_grade=? WHERE session_id=? AND question_id=?",grade,sid,qid);recordPaperAttempt(sid,q,grade,get(q,"response"),grade==1);});
    return response(200,map("session",sessionView(sid),"state",bootstrap()));
   }
   case "/api/import-paper"->{
    if(!b(f.get("authorized")))throw new IllegalArgumentException("请确认有权导入");
    Object payload=f.get("data");if(payload instanceof String z)payload=new Json(z).parse();
    if(!(payload instanceof Map<?,?>))throw new IllegalArgumentException("试卷须为 JSON 对象");Map<String,?> paper=(Map<String,?>)payload;
    String pid=field(paper,"paperId",100,true),kind=field(paper,"sourceKind",20,true),title=field(paper,"sourceTitle",200,true);var p=row("SELECT * FROM papers WHERE id=?",pid);
    if(p==null||n(p.get("year"))==0)throw new IllegalArgumentException("请选择已有历年试卷编号");if(!Arrays.asList("original","recall").contains(kind))throw new IllegalArgumentException("来源类型须为 original 或 recall");
    Object raw=paper.get("questions");if(!(raw instanceof List<?> l)||l.isEmpty()||l.size()>expected(p))throw new IllegalArgumentException("试题数量超过该科目上限");
    String qKind=get(p,"kind"),source=(kind.equals("original")?"个人原卷导入":"个人回忆卷导入")+"（未独立核验） · "+title;
    atomic(()->{var seen=new HashSet<Integer>();for(Object item:l){
     if(!(item instanceof Map<?,?>))throw new IllegalArgumentException("题目格式无效");Map<String,?> q=(Map<String,?>)item;
     int num=n(q.get("number"));if(num<1||num>expected(p)||!seen.add(num))throw new IllegalArgumentException("题号重复或超出范围");
     String node=field(q,"nodeId",60,true),stem=field(q,"stem",16000,true),ex=field(q,"explanation",16000,false);if(row("SELECT id FROM knowledge_nodes WHERE id=?",node)==null)throw new IllegalArgumentException("知识点无效: "+node);
     String link=url(field(q,"sourceUrl",1000,false)),id="paper-"+digest(OWNER+"\n"+pid+"\n"+kind+"\n"+num);
     int answer=-1;String ansText="";List<String> opts=Arrays.asList();
     if(qKind.equals("single")){opts=list(q.get("choices"));answer=n(q.get("answer"));if(opts.size()!=4||answer<0||answer>=4||opts.stream().anyMatch(k->k.trim().isEmpty()||k.length()>4000))throw new IllegalArgumentException("第 "+num+" 题选项或答案无效");}
     else ansText=field(q,"answerText",16000,true);
     var old=row("SELECT stem,answer,answer_text FROM questions WHERE id=?",id);
     if(old!=null&&(!get(old,"stem").equals(stem)||n(old.get("answer"))!=answer||!get(old,"answer_text").equals(ansText)))throw new IllegalArgumentException("第 "+num+" 题已存在不同版本，请先核对，未修改任何题");
     exec("INSERT OR IGNORE INTO questions VALUES (?,?,?,?,?,?,?,?,?,?,?,?)",id,pid,OWNER,node,String.valueOf(num),qKind,stem,answer,ansText,ex,source,link);for(int i=0;i<opts.size();i++)exec("INSERT OR IGNORE INTO choices VALUES (?,?,?)",id,i,opts.get(i));
    }});return response(200,map("state",bootstrap(),"count",l.size()));
   }
   case "/api/import-questions"->{
    if(!b(f.get("authorized")))throw new IllegalArgumentException("请确认有权导入");
    Object rawData=f.get("data");Object v=rawData instanceof String z?new Json(z).parse():rawData;if(!(v instanceof List<?>l)||l.isEmpty()||l.size()>20)throw new IllegalArgumentException("每批 1–20 道题");
    atomic(()->{for(Object item:l){
     if(!(item instanceof Map<?,?>))throw new IllegalArgumentException("题目格式无效");Map<String,?> q=(Map<String,?>)item;
     String paper=field(q,"paper",100,true),num=field(q,"number",30,true),node=field(q,"nodeId",60,true),stem=field(q,"stem",12000,true),ex=field(q,"explanation",16000,false),kind=field(q,"kind",20,false);
     if(kind.trim().isEmpty())kind="single";var p=row("SELECT url FROM papers WHERE id=?",paper);if(p==null||row("SELECT id FROM knowledge_nodes WHERE id=?",node)==null)throw new IllegalArgumentException("试卷或知识点无效");
     String source=url(field(q,"sourceUrl",1000,false));if(source.isEmpty())source=get(p,"url");String id="imp-"+digest(OWNER+"\n"+paper+"\n"+num+"\n"+stem);
     int answer=-1;String answerText="";List<String> opts=Arrays.asList();if(kind.equals("single")){opts=list(q.get("choices"));answer=n(q.get("answer"));if(opts.size()<2||opts.size()>8||answer<0||answer>=opts.size()||opts.stream().anyMatch(k->k.trim().isEmpty()||k.length()>4000))throw new IllegalArgumentException("选项或答案无效");}else if(kind.equals("case"))answerText=field(q,"answerText",16000,true);else throw new IllegalArgumentException("题型无效");
     exec("INSERT OR IGNORE INTO questions VALUES (?,?,?,?,?,?,?,?,?,?,?,?)",id,paper,OWNER,node,num,kind,stem,answer,answerText,ex,"个人导入 · 未独立核验",source);for(int i=0;i<opts.size();i++)exec("INSERT OR IGNORE INTO choices VALUES (?,?,?)",id,i,opts.get(i));
    }});return response(200,map("state",bootstrap(),"count",l.size()));
   }
   default->{return response(404,map("error","接口不存在"));}
  }

 }
}
