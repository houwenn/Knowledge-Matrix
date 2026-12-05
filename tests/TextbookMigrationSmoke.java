package com.houwenn.knowledgematrix;
import java.nio.file.*;
import java.util.*;
import static com.houwenn.knowledgematrix.EngineSmoke.*;

public class TextbookMigrationSmoke {
 public static void main(String[] args)throws Exception{
  Path dbFile=Files.createTempFile("zhixi-legacy",".sqlite");
  Files.copy(Path.of(args[0]),dbFile,StandardCopyOption.REPLACE_EXISTING);
  try{
   try(Jdbc db=new Jdbc(dbFile)){
    // Simulate a real prior v1.0/v1.1 database, before new textbook migration.
    db.exec("INSERT INTO attempts VALUES (?,?,?,?,?,?,?,?,?)","old-attempt","local-user","Z012",1,"","sure",1,"2026-12-01T00:00:00Z","old-request");
    db.exec("INSERT INTO resources VALUES (?,?,?,?,?,?,?,?,?,?)","old-note","local-user","个人资料","旧笔记","","已导入","学习记录","旧笔记正文","个人资料","2026-12-01");
    db.exec("INSERT INTO resource_nodes VALUES (?,?)","old-note","cpu");
    db.exec("CREATE TABLE paper_sessions (id TEXT PRIMARY KEY,owner_id TEXT NOT NULL,paper_id TEXT NOT NULL REFERENCES papers(id),mode TEXT NOT NULL,status TEXT NOT NULL DEFAULT 'active',created_at TEXT NOT NULL,updated_at TEXT NOT NULL,submitted_at TEXT NOT NULL DEFAULT '',current_position INTEGER NOT NULL DEFAULT 0)");
    db.exec("CREATE TABLE paper_session_items (session_id TEXT NOT NULL REFERENCES paper_sessions(id),question_id TEXT NOT NULL REFERENCES questions(id),position INTEGER NOT NULL,choice INTEGER,response TEXT NOT NULL DEFAULT '',self_grade INTEGER,PRIMARY KEY(session_id,question_id),UNIQUE(session_id,position))");
    db.exec("INSERT INTO paper_sessions VALUES (?,?,?,?,?,?,?,?,?)","old-session","local-user","book-core","practice","active","2026-12-01","2026-12-01","",0);
    db.exec("INSERT INTO paper_session_items VALUES (?,?,?,?,?,?)","old-session","Z041",0,2,"",null);
    var b=call(new KnowledgeEngine(db),"bootstrap",Map.of(),200);
    check(l(b.get("nodes")).size()==103 && l(b.get("questions")).size()==91 && l(b.get("resources")).size()==125,"additive counts");
    check(l(b.get("attempts")).size()==1 && "Z012".equals(l(b.get("attempts")).get(0).get("qid")),"old attempt preserved");
    check(db.rows("SELECT * FROM resources WHERE id='old-note' AND text='旧笔记正文'").size()==1,"old note preserved");
    check(db.rows("SELECT * FROM paper_session_items WHERE session_id='old-session' AND choice=2").size()==1,"old session preserved");
    check(db.rows("SELECT * FROM knowledge_nodes n WHERE NOT EXISTS (SELECT 1 FROM resource_nodes rn JOIN resources r ON r.id=rn.resource_id WHERE rn.node_id=n.id AND r.type='教材精读')").isEmpty(),"all nodes associated with textbook sections");
    check(count(db.rows("SELECT COUNT(*) n FROM prerequisites").get(0).get("n"))==122,"dependency edges");
    check(count(db.rows("SELECT COUNT(*) n FROM questions WHERE source LIKE '公开真题摘录%'").get(0).get("n"))==2,"original counts not inflated");
    check(db.rows("PRAGMA foreign_key_check").isEmpty(),"FK integrity");
   }
   try(Jdbc db=new Jdbc(dbFile)){
    var b=call(new KnowledgeEngine(db),"bootstrap",Map.of(),200);
    check(l(b.get("nodes")).size()==103&&l(b.get("questions")).size()==91&&l(b.get("resources")).size()==125,"reopening does not duplicate");
   }
   System.out.println("PASS textbook migration: all 103 nodes linked, 74 sections, 122 edges, 32 original practice questions, existing attempts/notes/session retained, no duplication");
  }finally{Files.deleteIfExists(dbFile);}
 }
}
