package com.houwenn.knowledgematrix;
import java.sql.*;
import java.util.*;
import java.nio.file.*;

public class EngineSmoke {
 static class Jdbc implements KnowledgeEngine.Database, AutoCloseable {
  Connection conn;
  Jdbc(Path p)throws Exception{conn=DriverManager.getConnection("jdbc:sqlite:"+p);conn.createStatement().execute("PRAGMA foreign_keys=ON");}
  public List<Map<String,Object>> rows(String sql,Object...args)throws Exception{
   try(PreparedStatement s=conn.prepareStatement(sql)){for(int n=0;n<args.length;n++)s.setObject(n+1,args[n]);try(ResultSet r=s.executeQuery()){
    List<Map<String,Object>> list=new ArrayList<>();ResultSetMetaData md=r.getMetaData();while(r.next()){Map<String,Object>row=new LinkedHashMap<>();for(int i=1;i<=md.getColumnCount();i++)row.put(md.getColumnLabel(i),r.getObject(i));list.add(row);}return list;}}
  }
  public void exec(String sql,Object...args)throws Exception{try(PreparedStatement s=conn.prepareStatement(sql)){for(int n=0;n<args.length;n++)s.setObject(n+1,args[n]);s.executeUpdate();}}
  public void atomic(KnowledgeEngine.Throwing job)throws Exception{conn.setAutoCommit(false);try{job.run();conn.commit();}catch(Exception e){conn.rollback();throw e;}finally{conn.setAutoCommit(true);}}
  public void close()throws Exception{conn.close();}
 }
 @SuppressWarnings("unchecked") static Map<String,Object> m(Object x){return (Map<String,Object>)x;}
 @SuppressWarnings("unchecked") static List<Map<String,Object>> l(Object x){return (List<Map<String,Object>>)x;}
 static long count(Object o){return ((Number)o).longValue();}
 static void check(boolean b,String s){if(!b)throw new AssertionError(s);}
 static Map<String,Object> call(KnowledgeEngine e,String p,Map<String,Object> param,int status){
  Map<String,Object> r=m(new KnowledgeEngine.Json(e.invoke(p,KnowledgeEngine.json(param))).parse());
  check(count(r.get("status"))==status,p+" "+r.get("status")+" "+(status==200?"":r.get("data")));
  return m(r.get("data"));
 }
 public static void main(String[] args)throws Exception{
  Path file=Files.createTempFile("zhixi-android-test",".sqlite");
  Files.copy(Path.of(args[0]),file,StandardCopyOption.REPLACE_EXISTING);
  try{
   try(Jdbc db=new Jdbc(file)){
    KnowledgeEngine e=new KnowledgeEngine(db);
    Map<String,Object> b=call(e,"bootstrap",Map.of(),200);
    check(l(b.get("nodes")).size()==103&&l(b.get("questions")).size()==91&&l(b.get("resources")).size()==124,"seed counts");
    check(count(m(b.get("dataset")).get("textbookSections"))==74,"textbook section metadata");
    check(l(b.get("resources")).stream().filter(x->"教材精读".equals(x.get("type"))).count()==74,"textbook sections");
    check(l(b.get("questions")).stream().noneMatch(q->q.containsKey("answer")),"answer leak");
    Map<String,Object> q=l(b.get("questions")).stream().filter(x->"Z012".equals(x.get("id"))).findFirst().orElseThrow();
    Map<String,Object> attempt=Map.of("qid",q.get("id"),"choice",1,"confidence","sure","requestId","test");
    Map<String,Object> a=call(e,"attempt",attempt,200);
    check(Boolean.TRUE.equals(m(a.get("result")).get("correct")),"correct answer");
    a=call(e,"attempt",attempt,200);check(count(m(m(a.get("state")).get("stats")).get("attempts"))==1,"idempotence");
    call(e,"attempt",Map.of("qid",q.get("id"),"choice",1.5,"confidence","sure"),400);
    q=l(b.get("questions")).stream().filter(x->"case".equals(x.get("kind"))).findFirst().orElseThrow();
    check(call(e,"case-reference",Map.of("qid",q.get("id"),"response","试写"),200).get("answerText").toString().length()>20,"case answer");
    call(e,"attempt",Map.of("qid",q.get("id"),"choice",1,"confidence","unsure","response","试写","requestId","case"),200);
    Map<String,Object> book=call(e,"resource-detail?id=bk20",Map.of(),200);
    check(book.get("text").toString().length()>30000&&book.get("license").toString().contains("CC BY-SA"),"book body");
    check(!l(call(e,"suggest",Map.of("text","函数依赖与候选键"),200).get("matches")).isEmpty(),"suggestion");
    call(e,"resource",Map.of("title","测试笔记","text","复习范式","nodes","rel-fd"),200);
    call(e,"resource",Map.of("title","无效","text","测试","nodes","bad-id"),400);
    var question=Map.of("paper","2025-single","number","personal-1","nodeId","rel-model","kind","single","stem","知识检查","choices",List.of("是","否"),"answer",0);
    call(e,"import-questions",Map.of("data",List.of(question),"authorized",true),200);
    call(e,"import-questions",Map.of("data",List.of(question),"authorized",true),200);
    call(e,"import-questions",Map.of("data",List.of(question),"authorized",false),400);
    check(db.rows("PRAGMA foreign_key_check").isEmpty(),"foreign keys");
   }
   try(Jdbc db=new Jdbc(file)){
    var b=call(new KnowledgeEngine(db),"bootstrap",Map.of(),200);
    check(count(m(b.get("stats")).get("attempts"))==2,"persistence");
    check(l(b.get("resources")).size()==125&&l(b.get("questions")).size()==92,"import persistence/deduplication");
   }
   System.out.println("PASS Android Java knowledge engine: 103 nodes, 91 questions, 124 resources, answers, cases, deduplication, full text, notes, import, persistence, FK checks");
  }finally{Files.deleteIfExists(file);}
 }
}
