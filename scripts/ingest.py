"""Fetch only public, user-authorized/open sources. No sign-in, paywall or hidden endpoint.
Raw cache is local. Publish extracted open-license book text, publisher catalogue metadata,
paper metadata, and independently rewritten study items with source provenance."""
import argparse, hashlib, html, json, re, time, urllib.request
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import urljoin
from datetime import datetime,timezone
ROOT=Path(__file__).resolve().parents[1]
BASE='https://hellowac.github.io/practical_db_textbook-zh-cn/'
PUB='https://www.tup.tsinghua.edu.cn/bookscenter/book_09028801.html'
CAT='https://www.tup.tsinghua.edu.cn/bookscenter/bookcatalog?id=09028801'
SYL='https://www.tup.tsinghua.edu.cn/upload/books/yz/053615-01.pdf'
INDEX='https://m.educity.cn/rk/5540060.html'
LICENSE='CC BY-SA 4.0 — https://creativecommons.org/licenses/by-sa/4.0/'
BOOK_ATTR='《数据库实用入门》（A Practical Introduction to Databases），Christopher Painter-Wakefield；中文网站 hellowac/practical_db_textbook-zh-cn；CC BY-SA 4.0。提取页面正文纯文本（移除网页导航和交互元素，保留双语文本），未声称为软考指定教材。'
SOURCE_URLS={
 'q2020':'https://ebook.qicoder.com/数据库系统工程师/notes/2020年数据库系统工程师考试上午真题（专业解析+参考答案）.html',
 'q2020case':'https://ebook.qicoder.com/数据库系统工程师/notes/2020年数据库系统工程师考试下午真题（专业解析+参考答案）.html',
 'q2021':'https://www.rkpass.cn/paper_fenlei_word.jsp?paper_id=721',
 'q2021dist':'https://www.rkpass.cn/tk_timu_top/timu_topn_0021000.html',
 'q2021case':'https://ebook.qicoder.com/数据库系统工程师/notes/2021年上半年数据库下午真题.html',
 'q2022a':'https://www.educity.cn/rk/2374475.html','q2022b':'https://www.educity.cn/rk/2374477.html','q2022c':'https://www.educity.cn/rk/2374480.html',
 'q2023':'https://www.rkpass.cn/tk_timu_top/timu_topn_0011000.html','q2023stats':'https://www.rkpass.cn/tk_paper/10_893_xuanze.html',
 'q2024':'https://www.educity.cn/rk/5314884.html','q2025':'https://www.rkpass.cn/tk_paper/10_1011_xuanze.html',
 'q2026':'https://www.educity.cn/rk/5523028.html','q2026case':'https://www.educity.cn/rk/5523027.html',
}
MODULES=[('hardware','计算机系统知识'),('language','程序语言基础'),('algorithm','数据结构与算法'),('os','操作系统'),('network','计算机网络'),('db','数据库技术基础'),('rel','关系数据库'),('sql','SQL 语言'),('nosql','NoSQL 数据库'),('engineering','系统开发与运行'),('design','数据库设计'),('transaction','事务与恢复'),('cloud','云计算与大数据'),('application','数据库应用技术'),('standards','标准与知识产权'),('case','案例分析')]
BOOK_MAP={3:'db-model,sql-select',4:'sql-select',5:'sql-select,sql-dml',6:'sql-join',7:'sql-dml',8:'sql-dml,db-integrity',9:'db-integrity,design-quality',10:'sql-subquery',11:'sql-group',12:'sql-subquery,rel-model',13:'sql-view,sql-dml',14:'design-erd,design-logical',15:'design-erd',16:'design-logical,db-integrity,case-design',17:'design-erd',18:'rel-model,db-integrity,rel-key',19:'rel-model,sql-subquery',20:'rel-fd,rel-key,rel-2nf,rel-3nf,rel-decompose',21:'rel-model,sql-select,sql-group'}
class Article(HTMLParser):
 def __init__(self):
  super().__init__(convert_charrefs=True);self.on=False;self.skip=0;self.parts=[];self.title=[];self.in_title=False
 def handle_starttag(self,tag,attrs):
  d=dict(attrs)
  if tag=='article':self.on=True
  if not self.on:return
  if tag in ('script','style','svg','button') or (tag=='a' and ('headerlink' in d.get('class','') or 'md-content__button' in d.get('class',''))):self.skip+=1
  if self.skip:return
  if tag=='h1':self.in_title=True
  if tag in ('p','h1','h2','h3','h4','li','pre','tr','div','br','section'):self.parts.append('\n')
  if tag in ('td','th'):self.parts.append(' | ')
 def handle_endtag(self,tag):
  if not self.on:return
  if self.skip:
   if tag in ('script','style','svg','button','a'):self.skip-=1
   return
  if tag=='article':self.on=False
  if tag=='h1':self.in_title=False
  if tag in ('p','h1','h2','h3','h4','li','pre','tr','div','section'):self.parts.append('\n')
 def handle_data(self,d):
  if self.on and not self.skip:
   self.parts.append(d)
   if self.in_title:self.title.append(d)
 def result(self):
  text='\n'.join(re.sub(r'[ \t]+',' ',line).strip() for line in ''.join(self.parts).splitlines())
  return ''.join(self.title).strip(),re.sub(r'\n{3,}','\n\n',text).strip()
def get(cache,name,url,refresh=False):
 p=cache/name
 if refresh or not p.exists():
  # direct public URL only; stop on any denial/no authorization
  req=urllib.request.Request(url,headers={'User-Agent':'Zhixi-Personal-Study/1.0'})
  with urllib.request.urlopen(req,timeout=30) as r:
   raw=r.read(8_000_001)
   if len(raw)>8_000_000:raise ValueError('resource too large')
  p.write_bytes(raw);time.sleep(.5)
 return p.read_bytes()
def main():
 ap=argparse.ArgumentParser();ap.add_argument('--cache',type=Path,default=ROOT/'raw-cache');ap.add_argument('--refresh',action='store_true');a=ap.parse_args();c=a.cache;c.mkdir(parents=True,exist_ok=True)
 def fetch(f,u):return get(c,f,u,a.refresh)
 bookindex=fetch('openbook.html',BASE+'').decode('utf-8')
 if 'creativecommons.org/licenses/by-sa/4.0/' not in bookindex:raise ValueError('book license missing: do not import')
 links=list(dict.fromkeys(re.findall(r'href="((?:PART[123]_[^"]+)\.html)"',bookindex)))
 if len(links)!=22:raise ValueError(f'Unexpected chapter index: {len(links)}')
 catalog=fetch('catalog.html',CAT).decode('utf-8')
 catalog_text=html.unescape(re.sub('<[^>]+>','\n',catalog))
 headings=[]
 for row in catalog_text.splitlines():
  m=re.match(r'\s*第\s*(\d+)\s*章\s*(.+?)\s+(\d+)\s*$',row)
  if m:headings.append((int(m[1]),m[2],int(m[3])))
 if len(headings)!=16:raise ValueError('catalogue must have 16 chapters')
 syllabus=fetch('officialsyllabus.pdf',SYL)
 if not syllabus.startswith(b'%PDF'):raise ValueError('invalid syllabus PDF')
 pub=fetch('publisher.html',PUB)
 index=fetch('edu-index.html',INDEX).decode('utf-8')
 paper_urls={}
 for url,t in re.findall(r'<a[^>]*href=["\']([^"\']+)["\'][^>]*>(.*?)</a>',index,re.S|re.I):
  t=html.unescape(re.sub('<[^>]+>','',t)).strip()
  if 'tiku2/' in url and '数据库系统工程师' in t:
   yr=re.search(r'20\d\d',t)[0];section='case' if '应用技术' in t else 'single';paper_urls[yr+'-'+section]=(url,t)
 paper_urls['2026-case']=(SOURCE_URLS['q2026case'],'2026年上半年应用技术考生回忆版')
 nodes=[]
 for line in (ROOT/'data/knowledge.tsv').read_text().splitlines():
  mid,id,name,desc,keys,pre=line.split('\t')
  nodes.append(dict(id=id,moduleId=mid,name=name,description=desc,keywords=keys.split('|'),prerequisites=pre.split(',') if pre else []))
 nodeids={n['id'] for n in nodes}
 bymod=lambda m:[n['id'] for n in nodes if n['moduleId']==m]
 resources=[]
 def resource(id,type,title,url,status,desc,text='',license='',ids=[]):
  resources.append(dict(id=id,type=type,title=title,url=url,status=status,description=desc,text=text,license=license,nodes=ids))
 resource('syllabus','考试大纲','数据库系统工程师考试大纲（公开出版预览）',SYL,'已抓取 · 目录依据','出版社公开 PDF（SHA-256 '+hashlib.sha256(syllabus).hexdigest()[:16]+'…）；用于知识结构核对。文件原文请查看来源。','考试覆盖计算机系统、程序语言、数据结构、操作系统与网络、数据库理论、SQL、数据库设计、事务管理、数据库应用、信息技术标准等。节点为学习整理，不等同于官方大纲原文。','公开预览；仅保存摘要与链接',list(nodeids))
 resource('required-book','指定教材','数据库系统工程师教程（第4版）',PUB,'书目与目录已核实','王亚平、刘伟；清华大学出版社；ISBN 9787302568254。已抓取 16 章目录，指定教材正文需持有合法数字资料后导入。','\n'.join(f'第{i}章 {t}（第 {page} 页）' for i,t,page in headings),'出版社书目；仅目录事实与链接',list(nodeids))
 for (number,title,page),(mid,mname) in zip(headings,MODULES):
  id=f'catalog-{number:02}'
  lines=[n['name']+'：'+n['description'] for n in nodes if n['moduleId']==mid]
  resource(id,'学习笔记',f'第 {number} 章 · {title}',CAT,'已整理','按第4版教材目录组织的知识笔记（独立编写，非教材原文）。起始页 '+str(page),'\n\n'.join(lines),'独立学习摘要',bymod(mid))
 for i,path in enumerate(links):
  if i not in BOOK_MAP:continue
  raw=fetch('book_'+str(i)+'.html',urljoin(BASE,path))
  parser=Article();parser.feed(raw.decode('utf-8'));title,body=parser.result()
  if not title or len(body)<150:raise ValueError(f'chapter extraction failure {i} {title} {len(body)}')
  resource('bk'+str(i),'开放教材',title,urljoin(BASE,path),'正文已入库',BOOK_ATTR,body,LICENSE,BOOK_MAP[i].split(','))
  SOURCE_URLS['bk'+str(i)]=urljoin(BASE,path)
  print('open chapter',i,title,len(body))
 papers=[]
 for year in range(2020,2027):
  for kind,label in [('single','综合知识'),('case','案例分析')]:
   id=f'{year}-{kind}';url,title=paper_urls.get(id,('',f'{year}年 数据库系统工程师 {label}'))
   count=None
   f=c/('paper_'+id+'.html')
   if url and id in paper_urls and 'tiku2/' in url:
    raw=fetch('paper_'+id+'.html',url).decode('utf-8')
    m=re.search(r'总(?:&nbsp;|\s)*题(?:&nbsp;|\s)*数：<span>(\d+)',raw)
    if m:count=int(m[1])
   papers.append(dict(id=id,year=year,session='下半年' if year==2020 else '上半年',section=label,title=f'{year}年'+('下半年' if year==2020 else '上半年')+' · '+label,url=url,status='来源已核实' if url else '完整来源待核验',kind=kind,expectedCount=count))
 papers.append(dict(id='book-core',year=0,session='',section='章节练习',title='开放教材 · 核心知识练习',url=BASE,status='课后知识练习',kind='single',expectedCount=None))
 questions=[]
 for i,line in enumerate((ROOT/'data/questions.tsv').read_text().splitlines()):
  paper,number,node,stem,choices,answer,explanation,source,key=line.split('\t')
  assert node in nodeids and key in SOURCE_URLS and paper in {p['id'] for p in papers},line
  opts=choices.split('|') if choices else []
  q=dict(id=f'Z{i+1:03}',paper=paper,nodeId=node,number=number,kind='single' if opts else 'case',stem=stem,choices=opts,answer=int(answer),answerText=explanation if not opts else '',explanation=explanation if opts else '对照参考答案及关键步骤进行自评。',source=source,sourceUrl=SOURCE_URLS[key])
  questions.append(q)
 # Register public exam URLs separately as provenance; do not replicate commercial answers.
 for p in papers:
  if p['year']==0:continue
  subset=[q for q in questions if q['paper']==p['id']]
  p['status']='部分考点已整理' if subset else ('来源仅登记' if p['url'] else '待补充')
  if p['url']:
   resource('source-'+p['id'],'试卷来源',p['title'],p['url'],p['status'],('第三方公开试卷信息，非官方全文。已整理 '+str(len(subset))+' 道关联练习；可在试卷中心按年查看。'),'', '来源链接；非完整试卷授权',[*dict.fromkeys(q['nodeId'] for q in subset)])
 # Validate edges, references, DAG and choice keys.
 seen=set()
 def visit(n,stack):
  if n in stack:raise ValueError('cycle '+n)
  if n in seen:return
  for p in next(x for x in nodes if x['id']==n)['prerequisites']:visit(p,stack|{n})
  seen.add(n)
 for n in nodeids:visit(n,set())
 assert all(set(r['nodes'])<=nodeids for r in resources)
 assert all(q['answer']==-1 and q['answerText'] or 0<=q['answer']<len(q['choices']) for q in questions)
 summary={'textbookChapters':16,'openChapters':len(BOOK_MAP),'openTextChars':sum(len(r['text']) for r in resources if r['type']=='开放教材'),'paperSources':sum(bool(p['url']) and p['year']>0 for p in papers),'pastPaperAdapted':sum('考点改编' in q['source'] for q in questions),'pastPaperTopicPractice':sum(q['source'].startswith('考情') for q in questions),'textbookPractice':sum(q['paper']=='book-core' for q in questions),'verbatimPastQuestions':sum('题摘录' in q['source'] for q in questions),'pastQuestionOriginal':sum(q['source'].startswith('公开真题摘录') for q in questions),'recalledOriginal':sum(q['source'].startswith('公开回忆题摘录') for q in questions),'sourceNote':'真题来源为公开第三方资料；题目为少量公开原题摘录、核对考点后独立改写或考情练习，非官方完整卷。指定教材仅目录与笔记，开放教材为已抓取正文。'}
 seed=dict(version='1.0',ingested='2026-12-05',exam=dict(id='rk-db',name='软考 · 数据库系统工程师'),modules=[dict(id=m,name=n) for m,n in MODULES],nodes=nodes,resources=resources,papers=papers,questions=questions,summary=summary)
 (ROOT/'data/seed.json').write_text(json.dumps(seed,ensure_ascii=False,separators=(',',':')))
 print(json.dumps(summary,ensure_ascii=False), 'nodes',len(nodes),'edges',sum(len(n['prerequisites']) for n in nodes),'resources',len(resources),'questions',len(questions))
if __name__=='__main__':main()
