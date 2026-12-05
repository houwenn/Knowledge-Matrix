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
 Map<String,Object> bootstrap()throws Exception{
  var qs=questions();var ats=rows("SELECT a.question_id AS qid,a.choice,a.response,a.confidence,a.correct,a.created_at AS time,q.node_id AS nodeId,q.answer,q.answer_text AS answerText,q.explanation FROM attempts a JOIN questions q ON q.id=a.question_id WHERE a.owner_id=? ORDER BY a.created_at,a.rowid",OWNER);ats.forEach(a->a.put("correct",n(a.get("correct"))==1));
  var edges=rows("SELECT * FROM prerequisites");var rs=rows("SELECT id,type,title,url,status,description,substr(text,1,140) AS excerpt,length(text) AS contentLength,license FROM resources WHERE owner_id='' OR owner_id=? ORDER BY rowid",OWNER);var rns=rows("SELECT * FROM resource_nodes");
  for(var r:rs){r.put("text","");r.put("nodes",rns.stream().filter(e->get(e,"resource_id").equals(get(r,"id"))).map(e->e.get("node_id")).collect(Collectors.toList()));}
  var ps=rows("SELECT * FROM papers ORDER BY year DESC,section,id");for(var p:ps){p.put("expectedCount",p.remove("expected_count"));p.put("count",qs.stream().filter(q->get(q,"paper").equals(get(p,"id"))).count());}
  List<Map<String,Object>> nodes=new ArrayList<>();
  for(var node:rows("SELECT k.*,m.name AS module_name FROM knowledge_nodes k JOIN modules m ON k.module_id=m.id ORDER BY m.sort,k.sort")){
   String id=get(node,"id");var avail=qs.stream().filter(q->get(q,"nodeId").equals(id)).collect(Collectors.toList());var all=ats.stream().filter(a->get(a,"nodeId").equals(id)).collect(Collectors.toList());
   Map<String,Map<String,Object>> first=new LinkedHashMap<>();all.forEach(a->first.putIfAbsent(get(a,"qid"),a));
   int sum=0,secure=0,correct=0;for(var a:first.values())if(b(a.get("correct"))){int score=switch(get(a,"confidence")){case "sure"->100;case "unsure"->70;default->40;};sum+=score;correct++;if(score==100)secure++;}
   Integer score=first.isEmpty()?null:Math.round((float)sum/first.size());String status=score==null?"未测评":secure>=2&&score>=80?"初步掌握":score>=70?"待验证":score>=45?"待巩固":"薄弱";
   nodes.add(map("id",id,"group",node.get("module_name"),"name",node.get("name"),"description",node.get("description"),"keywords",new Json(get(node,"keywords")).parse(),"prerequisites",edges.stream().filter(e->get(e,"node_id").equals(id)).map(e->e.get("prerequisite_id")).collect(Collectors.toList()),"score",score,"status",status,"evidence",first.size(),"available",avail.size(),"correct",correct,"attemptCount",all.size()));
  }
  var stats=map("answered",ats.stream().map(a->a.get("qid")).distinct().count(),"total",qs.size(),"attempts",ats.size(),"accuracy",ats.isEmpty()?null:Math.round(100f*ats.stream().filter(a->b(a.get("correct"))).count()/ats.size()),"measured",nodes.stream().filter(x->x.get("score")!=null).count(),"mastered",nodes.stream().filter(x->get(x,"status").equals("初步掌握")).count(),"papers",ps.size(),"resources",rs.size());
  return map("exam","软考 · 数据库系统工程师","mode","Android · 离线数据库","version","1.0","nodes",nodes,"questions",qs,"resources",rs,"papers",ps,"attempts",ats,"stats",stats,"dataset",new Json(get(row("SELECT value FROM dataset_metadata WHERE key='summary'"),"value")).parse());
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
   String path="/api/"+route;
   if(path.equals("/api/bootstrap"))return response(200,bootstrap());
   if(path.equals("/api/health"))return response(200,map("ok",true,"database","Android SQLite","version","1.0"));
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
