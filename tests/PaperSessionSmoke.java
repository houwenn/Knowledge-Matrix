package com.houwenn.knowledgematrix;
import java.nio.file.*;
import java.util.*;
import static com.houwenn.knowledgematrix.EngineSmoke.*;

public class PaperSessionSmoke {
 static Map<String,Object> paper(Map<String,Object> state,String id){return l(state.get("papers")).stream().filter(p->id.equals(p.get("id"))).findFirst().orElseThrow();}
 static Map<String,Object> session(Map<String,Object> result){return m(result.get("session"));}
 public static void main(String[] args)throws Exception{
  Path file=Files.createTempFile("zhixi-v11",".sqlite");Files.copy(Path.of(args[0]),file,StandardCopyOption.REPLACE_EXISTING);
  String sid;
  try {
   try(Jdbc db=new Jdbc(file)){
    KnowledgeEngine e=new KnowledgeEngine(db);
    var before=call(e,"bootstrap",Map.of(),200);check(l(before.get("questions")).size()==91,"existing and newly added learning content");
    check(count(paper(before,"2022-single").get("originalCount"))==2,"only two original excerpts");
    call(e,"paper-start",Map.of("paperId","2022-single"),400);
    var partial=session(call(e,"paper-start",Map.of("paperId","2022-single","allowPartial",true),200));check(count(partial.get("total"))==2&&"partial".equals(partial.get("mode")),"partial excludes adaptations");
    var data=new ArrayList<Map<String,Object>>();
    for(int i=1;i<=75;i++)data.add(Map.of("number",i,"nodeId","rel-model","stem","仅用于自动化测试的原创题 "+i,"choices",List.of("A","B","C","D"),"answer",i%4,"explanation","测试解析"));
    var importDoc=Map.of("paperId","2025-single","sourceKind","original","sourceTitle","仅测试（不会进入产品数据库）","questions",data);
    var imp=call(e,"import-paper",Map.of("authorized",true,"data",importDoc),200);
    check(Boolean.TRUE.equals(paper(m(imp.get("state")),"2025-single").get("complete")),"75 consecutive original rows");
    call(e,"import-paper",Map.of("authorized",true,"data",importDoc),200);
    var started=session(call(e,"paper-start",Map.of("paperId","2025-single"),200));
    sid=(String)started.get("id");check(count(started.get("total"))==75&&"complete".equals(started.get("mode")),"full paper");
    var firstItem=l(started.get("items")).get(0);check(!firstItem.containsKey("answer")&&!firstItem.containsKey("correct"),"no premature answer");
    var drafted=session(call(e,"paper-save",Map.of("sessionId",sid,"qid",firstItem.get("qid"),"position",1,"choice",1),200));check(count(drafted.get("answered"))==1&&count(drafted.get("position"))==1,"persist choice and cursor");
    check(count(m(call(e,"bootstrap",Map.of(),200).get("stats")).get("attempts"))==0,"no grade before submit");
   }
   try(Jdbc db=new Jdbc(file)){
    KnowledgeEngine e=new KnowledgeEngine(db);var restored=session(call(e,"paper-get",Map.of("sessionId",sid),200));check(count(restored.get("answered"))==1&&count(restored.get("position"))==1,"resumption after reopen");
    var submitted=call(e,"paper-submit",Map.of("sessionId",sid),200);var s=session(submitted);
    check("submitted".equals(s.get("status"))&&count(s.get("correct"))==1&&count(s.get("objective"))==75,"whole paper grade with blanks");
    check(count(m(m(submitted.get("state")).get("stats")).get("attempts"))==1,"mastery attempts after submit");
    call(e,"paper-submit",Map.of("sessionId",sid),200);check(count(m(call(e,"bootstrap",Map.of(),200).get("stats")).get("attempts"))==1,"idempotent submit");
    call(e,"paper-save",Map.of("sessionId",sid,"qid",l(s.get("items")).get(0).get("qid"),"position",0,"choice",0),400);
    var cases=new ArrayList<Map<String,Object>>();
    for(int i=1;i<=5;i++)cases.add(Map.of("number",i,"nodeId","rel-model","stem","测试案例 "+i,"answerText","测试参考答案 "+i,"explanation","测试"));
    call(e,"import-paper",Map.of("authorized",true,"data",Map.of("paperId","2025-case","sourceKind","original","sourceTitle","测试","questions",cases)),200);
    var ca=session(call(e,"paper-start",Map.of("paperId","2025-case"),200));String cid=(String)ca.get("id"),qid=(String)l(ca.get("items")).get(0).get("qid");
    call(e,"paper-save",Map.of("sessionId",cid,"qid",qid,"position",0,"response","我自己推导的答案"),200);
    call(e,"paper-grade",Map.of("sessionId",cid,"qid",qid,"grade",1),400);
    call(e,"paper-submit",Map.of("sessionId",cid),200);
    var graded=session(call(e,"paper-grade",Map.of("sessionId",cid,"qid",qid,"grade",1),200));check(count(graded.get("graded"))==1&&count(graded.get("caseMastered"))==1,"case self-assessment");
    check(db.rows("PRAGMA foreign_key_check").isEmpty(),"FK integrity");
   }
   System.out.println("PASS paper sessions: migration, original-only fragments, 75/5 atomic import, no answer leak, draft & cursor restart persistence, grade/idempotence, case self-assessment, FK integrity");
  }finally{Files.deleteIfExists(file);}
 }
}
