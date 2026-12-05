from pathlib import Path
import sqlite3,json
root=Path(__file__).resolve().parents[1]
x=json.loads((root/'data/seed.json').read_text())
dest=root/'data/seed.sqlite'
if dest.exists():dest.unlink()
db=sqlite3.connect(dest)
db.executescript((root/'data/schema.sql').read_text())
db.execute("PRAGMA foreign_keys=ON")
db.execute("INSERT INTO exams VALUES (?,?)",(x['exam']['id'],x['exam']['name']))
db.executemany("INSERT INTO modules VALUES (?,?,?,?)",[(m['id'],x['exam']['id'],m['name'],i) for i,m in enumerate(x['modules'])])
db.executemany("INSERT INTO knowledge_nodes VALUES (?,?,?,?,?,?)",[(n['id'],n['moduleId'],n['name'],n['description'],json.dumps(n['keywords'],ensure_ascii=False),i) for i,n in enumerate(x['nodes'])])
db.executemany("INSERT INTO prerequisites VALUES (?,?)",[(n['id'],p) for n in x['nodes'] for p in n['prerequisites']])
db.executemany("INSERT INTO resources VALUES (?,?,?,?,?,?,?,?,?,?)",[(r['id'],'',r['type'],r['title'],r['url'],r['status'],r['description'],r['text'],r['license'],x['ingested']) for r in x['resources']])
db.executemany("INSERT INTO resource_nodes VALUES (?,?)",[(r['id'],n) for r in x['resources'] for n in r['nodes']])
db.executemany("INSERT INTO papers VALUES (?,?,?,?,?,?,?,?,?,?)",[(p['id'],x['exam']['id'],p['year'],p['session'],p['section'],p['title'],p['url'],p['status'],p['kind'],p['expectedCount']) for p in x['papers']])
db.executemany("INSERT INTO questions VALUES (?,?,?,?,?,?,?,?,?,?,?,?)",[(q['id'],q['paper'],'',q['nodeId'],q['number'],q['kind'],q['stem'],q['answer'],q['answerText'],q['explanation'],q['source'],q['sourceUrl']) for q in x['questions']])
db.executemany("INSERT INTO choices VALUES (?,?,?)",[(q['id'],i,c) for q in x['questions'] for i,c in enumerate(q['choices'])])
db.executemany("INSERT INTO dataset_metadata VALUES (?,?)",[('seed_version',x['version']),('summary',json.dumps(x['summary'],ensure_ascii=False))])
assert not db.execute("PRAGMA foreign_key_check").fetchall()
db.commit()
print('Seed database',dest.stat().st_size,'bytes',db.execute("select count(*) from questions").fetchone()[0],'questions')
db.close()
