CREATE TABLE exams (id TEXT PRIMARY KEY, name TEXT NOT NULL);
--> statement-breakpoint
CREATE TABLE modules (id TEXT PRIMARY KEY, exam_id TEXT NOT NULL REFERENCES exams(id), name TEXT NOT NULL, sort INTEGER NOT NULL);
--> statement-breakpoint
CREATE TABLE knowledge_nodes (id TEXT PRIMARY KEY, module_id TEXT NOT NULL REFERENCES modules(id), name TEXT NOT NULL, description TEXT NOT NULL, keywords TEXT NOT NULL, sort INTEGER NOT NULL);
--> statement-breakpoint
CREATE TABLE prerequisites (node_id TEXT NOT NULL REFERENCES knowledge_nodes(id), prerequisite_id TEXT NOT NULL REFERENCES knowledge_nodes(id), PRIMARY KEY(node_id,prerequisite_id), CHECK(node_id<>prerequisite_id));
--> statement-breakpoint
CREATE TABLE resources (id TEXT PRIMARY KEY, owner_id TEXT NOT NULL DEFAULT '', type TEXT NOT NULL, title TEXT NOT NULL, url TEXT NOT NULL DEFAULT '', status TEXT NOT NULL, description TEXT NOT NULL, text TEXT NOT NULL DEFAULT '', license TEXT NOT NULL DEFAULT '', created_at TEXT NOT NULL DEFAULT '');
--> statement-breakpoint
CREATE TABLE resource_nodes (resource_id TEXT NOT NULL REFERENCES resources(id), node_id TEXT NOT NULL REFERENCES knowledge_nodes(id), PRIMARY KEY(resource_id,node_id));
--> statement-breakpoint
CREATE TABLE papers (id TEXT PRIMARY KEY, exam_id TEXT NOT NULL REFERENCES exams(id), year INTEGER NOT NULL, session TEXT NOT NULL, section TEXT NOT NULL, title TEXT NOT NULL, url TEXT NOT NULL, status TEXT NOT NULL, kind TEXT NOT NULL, expected_count INTEGER);
--> statement-breakpoint
CREATE TABLE questions (id TEXT PRIMARY KEY, paper_id TEXT NOT NULL REFERENCES papers(id), owner_id TEXT NOT NULL DEFAULT '', node_id TEXT NOT NULL REFERENCES knowledge_nodes(id), number TEXT NOT NULL, kind TEXT NOT NULL DEFAULT 'single', stem TEXT NOT NULL, answer INTEGER NOT NULL, answer_text TEXT NOT NULL DEFAULT '', explanation TEXT NOT NULL, source TEXT NOT NULL, source_url TEXT NOT NULL DEFAULT '');
--> statement-breakpoint
CREATE TABLE choices (question_id TEXT NOT NULL REFERENCES questions(id), position INTEGER NOT NULL, text TEXT NOT NULL, PRIMARY KEY(question_id,position));
--> statement-breakpoint
CREATE TABLE attempts (id TEXT PRIMARY KEY, owner_id TEXT NOT NULL, question_id TEXT NOT NULL REFERENCES questions(id), choice INTEGER NOT NULL, response TEXT NOT NULL DEFAULT '', confidence TEXT NOT NULL CHECK(confidence IN ('sure','unsure','guess')), correct INTEGER NOT NULL CHECK(correct IN (0,1)), created_at TEXT NOT NULL, request_id TEXT NOT NULL, UNIQUE(owner_id,request_id));
--> statement-breakpoint
CREATE INDEX attempts_owner_time ON attempts(owner_id,created_at,id);
--> statement-breakpoint
CREATE INDEX questions_by_paper ON questions(paper_id,node_id);
--> statement-breakpoint
CREATE INDEX resources_by_owner ON resources(owner_id);
--> statement-breakpoint
CREATE TABLE dataset_metadata (key TEXT PRIMARY KEY, value TEXT NOT NULL);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS paper_sessions (id TEXT PRIMARY KEY, owner_id TEXT NOT NULL, paper_id TEXT NOT NULL REFERENCES papers(id), mode TEXT NOT NULL, status TEXT NOT NULL DEFAULT 'active', created_at TEXT NOT NULL, updated_at TEXT NOT NULL, submitted_at TEXT NOT NULL DEFAULT '', current_position INTEGER NOT NULL DEFAULT 0);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS paper_session_items (session_id TEXT NOT NULL REFERENCES paper_sessions(id), question_id TEXT NOT NULL REFERENCES questions(id), position INTEGER NOT NULL, choice INTEGER, response TEXT NOT NULL DEFAULT '', self_grade INTEGER, PRIMARY KEY(session_id,question_id), UNIQUE(session_id,position));
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS paper_sessions_owner ON paper_sessions(owner_id,paper_id,updated_at);
