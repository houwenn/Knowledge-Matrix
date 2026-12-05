package com.houwenn.knowledgematrix;

import android.app.Activity;
import android.os.Bundle;
import android.content.Intent;
import android.database.Cursor;
import android.database.sqlite.SQLiteDatabase;
import android.graphics.Color;
import android.net.Uri;
import android.webkit.*;
import android.view.View;
import android.widget.TextView;
import java.io.*;
import java.util.*;
import java.nio.charset.StandardCharsets;

public final class MainActivity extends Activity {
 private static final String ORIGIN="https://app.zhixi.local";
 private static final String HOME=ORIGIN+"/index.html";
 private WebView web;
 private SQLiteDatabase db;
 private KnowledgeEngine engine;
 private volatile boolean destroyed;
 private ValueCallback<Uri[]> fileCallback;
 private static final int PICK_JSON=4201;
 @Override public void onCreate(Bundle state){
  super.onCreate(state);
  getWindow().setStatusBarColor(Color.WHITE);
  getWindow().setNavigationBarColor(Color.WHITE);
  getWindow().getDecorView().setSystemUiVisibility(View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR|View.SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR);
  try {
   File dest=getDatabasePath("learning.sqlite");
   File parent=dest.getParentFile(); if(!parent.exists()&&!parent.mkdirs())throw new IOException("无法创建数据库目录");
   if(!dest.exists()){
    File temp=new File(parent,"seed.tmp");
    try(InputStream in=getAssets().open("seed.sqlite"); FileOutputStream out=new FileOutputStream(temp)){
     byte[] buf=new byte[16384];int n;while((n=in.read(buf))>0)out.write(buf,0,n);out.getFD().sync();
    }
    if(!temp.renameTo(dest))throw new IOException("无法初始化数据库");
   }
   db=SQLiteDatabase.openDatabase(dest.getAbsolutePath(),null,SQLiteDatabase.OPEN_READWRITE);
   db.setForeignKeyConstraintsEnabled(true);
   db.enableWriteAheadLogging();
   engine=new KnowledgeEngine(new AndroidDatabase(db));
   web=new WebView(this);
   setContentView(web);
   WebSettings s=web.getSettings();
   s.setJavaScriptEnabled(true);s.setDomStorageEnabled(false);
   s.setAllowFileAccess(false);s.setAllowContentAccess(false);
   s.setAllowFileAccessFromFileURLs(false);s.setAllowUniversalAccessFromFileURLs(false);
   s.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
   s.setJavaScriptCanOpenWindowsAutomatically(false);
   s.setSupportMultipleWindows(false);
   s.setTextZoom(100);
   s.setBuiltInZoomControls(false);s.setDisplayZoomControls(false);
   web.setWebViewClient(new WebViewClient(){
    @Override public WebResourceResponse shouldInterceptRequest(WebView v,WebResourceRequest req){
     Uri u=req.getUrl();String p=u.getPath();
     if(!"https".equals(u.getScheme())||!"app.zhixi.local".equals(u.getHost())||u.getPort()!=-1||!req.getMethod().equals("GET"))return denied();
     String name,mime;
     if("/".equals(p)||"/index.html".equals(p)){name="index.html";mime="text/html";}
     else if("/app.js".equals(p)){name="app.js";mime="application/javascript";}
     else if("/app.css".equals(p)){name="app.css";mime="text/css";}
     else return denied();
     try {
      Map<String,String> h=new HashMap<>();
      h.put("Content-Security-Policy","default-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; connect-src 'none'; frame-src 'none'; object-src 'none'; base-uri 'none'; form-action 'none'");
      h.put("X-Content-Type-Options","nosniff");
      return new WebResourceResponse(mime,"UTF-8",200,"OK",h,getAssets().open("web/"+name));
     }catch(IOException e){return denied();}
    }
    @Override public boolean shouldOverrideUrlLoading(WebView v,WebResourceRequest req){
      if(!req.isForMainFrame())return true;
      Uri u=req.getUrl();if(HOME.equals(u.toString())||(ORIGIN+"/").equals(u.toString()))return false;
      if(("https".equals(u.getScheme())||"http".equals(u.getScheme()))&&u.getHost()!=null&&!u.getHost().equals("app.zhixi.local")){
        try{startActivity(new Intent(Intent.ACTION_VIEW,u));}catch(Exception e){android.widget.Toast.makeText(MainActivity.this,"没有可打开来源的浏览器",android.widget.Toast.LENGTH_SHORT).show();}
      }
      return true;
    }
   });
   web.setWebChromeClient(new WebChromeClient(){
    @Override public boolean onShowFileChooser(WebView view,ValueCallback<Uri[]> callback,FileChooserParams params){
     if(fileCallback!=null)fileCallback.onReceiveValue(null);
     fileCallback=callback;
     try{
      Intent pick=new Intent(Intent.ACTION_OPEN_DOCUMENT);
      pick.addCategory(Intent.CATEGORY_OPENABLE);pick.setType("*/*");
      pick.putExtra(Intent.EXTRA_MIME_TYPES,new String[]{"application/json","text/plain","application/octet-stream"});
      startActivityForResult(pick,PICK_JSON);
     }catch(Exception e){fileCallback.onReceiveValue(null);fileCallback=null;android.widget.Toast.makeText(MainActivity.this,"无法打开文件选择器，请粘贴 JSON",android.widget.Toast.LENGTH_SHORT).show();}
     return true;
    }
   });
   web.addJavascriptInterface(new Bridge(),"AndroidKnowledge");
   web.loadUrl(HOME);
  }catch(Exception e){
   android.util.Log.e("Zhixi","Initialization failed",e);
   TextView error=new TextView(this);error.setText("知习无法打开本地数据库。请关闭应用后重试。\n"+e.getClass().getSimpleName());error.setTextSize(18);error.setPadding(36,40,36,40);setContentView(error);
  }
 }
 private static WebResourceResponse denied(){return new WebResourceResponse("text/plain","UTF-8",403,"Forbidden",Collections.emptyMap(),new ByteArrayInputStream("Blocked".getBytes(StandardCharsets.UTF_8)));}
 public final class Bridge {
  @JavascriptInterface public String invoke(String route,String input){
   if(destroyed||engine==null)return "{\"status\":503,\"data\":{\"error\":\"数据库未就绪\"}}";
   return engine.invoke(route,input);
  }
 }
 @Override protected void onActivityResult(int code,int result,Intent data){
  super.onActivityResult(code,result,data);
  if(code==PICK_JSON&&fileCallback!=null){
   Uri picked=result==RESULT_OK&&data!=null?data.getData():null;
   fileCallback.onReceiveValue(picked==null?null:new Uri[]{picked});fileCallback=null;
  }
 }
 @Override public void onBackPressed(){
  if(web==null){super.onBackPressed();return;}
  web.evaluateJavascript("(function(){if(typeof page!=='undefined'&&page!=='home'){if(typeof activeResource!=='undefined'&&activeResource){activeResource=null;render();}else{navigate('home');}return true;}return false;})()",r->{if(!"true".equals(r))super.onBackPressed();});
 }
 @Override protected void onDestroy(){
  destroyed=true;
  if(fileCallback!=null){fileCallback.onReceiveValue(null);fileCallback=null;}
  if(web!=null){web.removeJavascriptInterface("AndroidKnowledge");web.stopLoading();web.destroy();}
  if(engine!=null){synchronized(engine){if(db!=null)db.close();}}
  super.onDestroy();
 }
 private static final class AndroidDatabase implements KnowledgeEngine.Database {
  final SQLiteDatabase db;
  AndroidDatabase(SQLiteDatabase db){this.db=db;}
  public List<Map<String,Object>> rows(String sql,Object... args){
   String[] bind=new String[args.length];for(int i=0;i<args.length;i++)bind[i]=args[i]==null?null:String.valueOf(args[i]);
   List<Map<String,Object>> result=new ArrayList<>();
   try(Cursor c=db.rawQuery(sql,bind)){
    String[] keys=c.getColumnNames();
    while(c.moveToNext()){
     Map<String,Object> row=new LinkedHashMap<>();
     for(int i=0;i<keys.length;i++){
      Object v;
      switch(c.getType(i)){
       case Cursor.FIELD_TYPE_INTEGER:v=c.getLong(i);break;
       case Cursor.FIELD_TYPE_FLOAT:v=c.getDouble(i);break;
       case Cursor.FIELD_TYPE_BLOB:v=c.getBlob(i);break;
       case Cursor.FIELD_TYPE_NULL:v=null;break;
       default:v=c.getString(i);
      }
      row.put(keys[i],v);
     }
     result.add(row);
    }
   }
   return result;
  }
  public void exec(String sql,Object... args){db.execSQL(sql,args);}
  public void atomic(KnowledgeEngine.Throwing task)throws Exception{
   db.beginTransaction();try{task.run();db.setTransactionSuccessful();}finally{db.endTransaction();}
  }
 }
}
