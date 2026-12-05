package com.houwenn.knowledgematrix;
import java.nio.file.*;
import java.nio.charset.StandardCharsets;
public class BridgeHarness {
 public static void main(String[] args)throws Exception{
  try(EngineSmoke.Jdbc db=new EngineSmoke.Jdbc(Path.of(args[0]))){
   String in=new String(System.in.readAllBytes(),StandardCharsets.UTF_8);
   System.out.println(new KnowledgeEngine(db).invoke(args[1],in));
  }
 }
}
