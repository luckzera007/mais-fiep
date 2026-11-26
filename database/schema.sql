-- +FIEP · Schema PostgreSQL (compatível com Supabase)
-- Execute em um banco vazio. Requer PostgreSQL 13+.

CREATE EXTENSION IF NOT EXISTS pgcrypto;
CREATE EXTENSION IF NOT EXISTS citext;
CREATE EXTENSION IF NOT EXISTS pg_trgm;

-- ============ ENUMS ============
CREATE TYPE user_role AS ENUM ('student','teacher','admin','moderator');
CREATE TYPE user_status AS ENUM ('active','suspended','pending');
CREATE TYPE post_category AS ENUM ('geral','academica','projeto','evento','duvida','conquista','oportunidade','aviso','divulgacao','comunidade');
CREATE TYPE visibility AS ENUM ('public','followers','private');
CREATE TYPE community_type AS ENUM ('public','private','class','course','unit','institutional');
CREATE TYPE member_role AS ENUM ('member','moderator','owner');
CREATE TYPE activity_status AS ENUM ('pending','in_progress','submitted','late','graded');
CREATE TYPE announcement_priority AS ENUM ('normal','important','urgent');
CREATE TYPE project_status AS ENUM ('idea','planning','developing','in_progress','done','archived');
CREATE TYPE task_status AS ENUM ('todo','doing','review','done');
CREATE TYPE task_priority AS ENUM ('low','medium','high');
CREATE TYPE report_status AS ENUM ('open','reviewing','resolved','rejected');
CREATE TYPE report_target AS ENUM ('post','comment','user','community','message');
CREATE TYPE report_reason AS ENUM ('spam','inappropriate','harassment','misinformation','rule_violation','other');
CREATE TYPE mod_action_type AS ENUM ('remove_content','suspend_user','reactivate_user','warn','dismiss','escalate');
CREATE TYPE opportunity_type AS ENUM ('internship','apprentice','job','scholarship','course','competition','hackathon','project','volunteer','program');
CREATE TYPE event_category AS ENUM ('academic','tech','sports','culture','workshop','lecture','fair','competition','networking');
CREATE TYPE notif_type AS ENUM ('message','like','comment','reply','mention','follower','invite','activity','deadline','announcement','event','project','community','classroom');

-- helper: updated_at automático
CREATE OR REPLACE FUNCTION set_updated_at() RETURNS trigger AS $$
BEGIN NEW.updated_at = now(); RETURN NEW; END; $$ LANGUAGE plpgsql;

-- ============ INSTITUIÇÃO ============
CREATE TABLE institutions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  email_domain text,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE units (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  institution_id uuid NOT NULL REFERENCES institutions(id) ON DELETE CASCADE,
  name text NOT NULL,
  city text,
  UNIQUE (institution_id, name)
);
CREATE TABLE courses (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  unit_id uuid NOT NULL REFERENCES units(id) ON DELETE CASCADE,
  name text NOT NULL,
  UNIQUE (unit_id, name)
);
CREATE TABLE classes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  course_id uuid NOT NULL REFERENCES courses(id) ON DELETE CASCADE,
  name text NOT NULL,
  year int CHECK (year BETWEEN 2000 AND 2100),
  UNIQUE (course_id, name, year)
);

-- ============ USUÁRIOS ============
CREATE TABLE users (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  email citext NOT NULL UNIQUE,
  password_hash text NOT NULL,
  full_name text NOT NULL CHECK (char_length(full_name) >= 3),
  role user_role NOT NULL DEFAULT 'student',
  status user_status NOT NULL DEFAULT 'active',
  unit_id uuid REFERENCES units(id) ON DELETE SET NULL,
  course_id uuid REFERENCES courses(id) ON DELETE SET NULL,
  class_id uuid REFERENCES classes(id) ON DELETE SET NULL,
  email_verified_at timestamptz,
  last_login_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TRIGGER trg_users_upd BEFORE UPDATE ON users FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE INDEX idx_users_unit_course ON users(unit_id, course_id);
CREATE INDEX idx_users_name_trgm ON users USING gin (full_name gin_trgm_ops);

CREATE TABLE user_profiles (
  user_id uuid PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  username citext NOT NULL UNIQUE CHECK (username ~ '^[a-z0-9_.]{3,30}$'),
  avatar_url text,
  bio text CHECK (char_length(bio) <= 500),
  interests text[] NOT NULL DEFAULT '{}',
  skills text[] NOT NULL DEFAULT '{}',
  portfolio jsonb NOT NULL DEFAULT '[]',   -- [{title, type, url, description}]
  links jsonb NOT NULL DEFAULT '[]',
  profile_visibility visibility NOT NULL DEFAULT 'public',
  allow_messages_from visibility NOT NULL DEFAULT 'public',
  onboarding_done boolean NOT NULL DEFAULT false,
  theme text NOT NULL DEFAULT 'system' CHECK (theme IN ('light','dark','system')),
  notif_prefs jsonb NOT NULL DEFAULT '{"messages":true,"posts":true,"events":true,"activities":true,"communities":true}'
);

CREATE TABLE followers (
  follower_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  followed_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (follower_id, followed_id),
  CHECK (follower_id <> followed_id)
);
CREATE INDEX idx_followers_followed ON followers(followed_id);

CREATE TABLE user_blocks (
  blocker_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  blocked_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (blocker_id, blocked_id),
  CHECK (blocker_id <> blocked_id)
);

CREATE TABLE sessions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  token_hash text NOT NULL UNIQUE,
  user_agent text,
  ip inet,
  created_at timestamptz NOT NULL DEFAULT now(),
  expires_at timestamptz NOT NULL,
  revoked_at timestamptz
);
CREATE INDEX idx_sessions_user ON sessions(user_id);

CREATE TABLE password_resets (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  token_hash text NOT NULL UNIQUE,
  expires_at timestamptz NOT NULL,
  used_at timestamptz
);

-- ============ COMUNIDADES ============
CREATE TABLE communities (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL UNIQUE,
  description text,
  category text,
  type community_type NOT NULL DEFAULT 'public',
  avatar_url text,
  banner_url text,
  rules text,
  scope_unit_id uuid REFERENCES units(id) ON DELETE SET NULL,
  scope_course_id uuid REFERENCES courses(id) ON DELETE SET NULL,
  scope_class_id uuid REFERENCES classes(id) ON DELETE SET NULL,
  created_by uuid REFERENCES users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE community_members (
  community_id uuid NOT NULL REFERENCES communities(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  role member_role NOT NULL DEFAULT 'member',
  status text NOT NULL DEFAULT 'active' CHECK (status IN ('active','pending','invited','banned')),
  joined_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (community_id, user_id)
);
CREATE INDEX idx_cm_user ON community_members(user_id);

-- ============ SALAS DE AULA ============
CREATE TABLE classrooms (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  description text,
  teacher_id uuid NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  course_id uuid REFERENCES courses(id) ON DELETE SET NULL,
  class_id uuid REFERENCES classes(id) ON DELETE SET NULL,
  access_code text NOT NULL UNIQUE DEFAULT upper(substr(md5(random()::text),1,6)),
  archived boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE classroom_members (
  classroom_id uuid NOT NULL REFERENCES classrooms(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  role text NOT NULL DEFAULT 'student' CHECK (role IN ('student','teacher','assistant')),
  joined_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (classroom_id, user_id)
);
CREATE INDEX idx_clm_user ON classroom_members(user_id);

-- ============ PROJETOS ============
CREATE TABLE projects (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  description text,
  objective text,
  category text,
  status project_status NOT NULL DEFAULT 'idea',
  owner_id uuid NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  community_id uuid REFERENCES communities(id) ON DELETE SET NULL,
  classroom_id uuid REFERENCES classrooms(id) ON DELETE SET NULL,
  technologies text[] NOT NULL DEFAULT '{}',
  needed_skills text[] NOT NULL DEFAULT '{}',
  links jsonb NOT NULL DEFAULT '[]',
  cover_url text,
  progress int NOT NULL DEFAULT 0 CHECK (progress BETWEEN 0 AND 100),
  is_public boolean NOT NULL DEFAULT true,
  due_date date,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TRIGGER trg_projects_upd BEFORE UPDATE ON projects FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TABLE project_members (
  project_id uuid NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  role_title text,
  joined_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (project_id, user_id)
);
CREATE TABLE project_tasks (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id uuid NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
  title text NOT NULL,
  description text,
  assignee_id uuid REFERENCES users(id) ON DELETE SET NULL,
  due_date date,
  priority task_priority NOT NULL DEFAULT 'medium',
  status task_status NOT NULL DEFAULT 'todo',
  position int NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX idx_tasks_project_status ON project_tasks(project_id, status);

-- ============ EVENTOS ============
CREATE TABLE events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title text NOT NULL,
  description text,
  category event_category NOT NULL DEFAULT 'academic',
  starts_at timestamptz NOT NULL,
  ends_at timestamptz,
  location text,
  link text,
  image_url text,
  capacity int CHECK (capacity IS NULL OR capacity > 0),
  organizer_id uuid REFERENCES users(id) ON DELETE SET NULL,
  community_id uuid REFERENCES communities(id) ON DELETE SET NULL,
  classroom_id uuid REFERENCES classrooms(id) ON DELETE SET NULL,
  project_id uuid REFERENCES projects(id) ON DELETE SET NULL,
  scope_unit_id uuid REFERENCES units(id) ON DELETE SET NULL,
  is_personal boolean NOT NULL DEFAULT false,   -- usado pela agenda pessoal
  color text,
  reminder_minutes int,
  created_at timestamptz NOT NULL DEFAULT now(),
  CHECK (ends_at IS NULL OR ends_at >= starts_at)
);
CREATE INDEX idx_events_starts ON events(starts_at);
CREATE TABLE event_participants (
  event_id uuid NOT NULL REFERENCES events(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  attended boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (event_id, user_id)
);

-- ============ FEED ============
CREATE TABLE posts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  author_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  category post_category NOT NULL DEFAULT 'geral',
  body text NOT NULL CHECK (char_length(body) BETWEEN 1 AND 5000),
  visibility visibility NOT NULL DEFAULT 'public',
  poll jsonb,                                   -- {question, options:[{id,text,votes}]}
  link_url text,
  shared_project_id uuid REFERENCES projects(id) ON DELETE SET NULL,
  shared_event_id uuid REFERENCES events(id) ON DELETE SET NULL,
  shared_post_id uuid REFERENCES posts(id) ON DELETE SET NULL,
  community_id uuid REFERENCES communities(id) ON DELETE CASCADE,
  is_removed boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TRIGGER trg_posts_upd BEFORE UPDATE ON posts FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE INDEX idx_posts_author ON posts(author_id, created_at DESC);
CREATE INDEX idx_posts_created ON posts(created_at DESC) WHERE NOT is_removed;
CREATE INDEX idx_posts_community ON posts(community_id, created_at DESC);
CREATE INDEX idx_posts_body_trgm ON posts USING gin (body gin_trgm_ops);

CREATE TABLE community_posts (       -- vínculo explícito post <-> comunidade (posts cruzados)
  community_id uuid NOT NULL REFERENCES communities(id) ON DELETE CASCADE,
  post_id uuid NOT NULL REFERENCES posts(id) ON DELETE CASCADE,
  pinned boolean NOT NULL DEFAULT false,
  PRIMARY KEY (community_id, post_id)
);
CREATE TABLE post_media (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  post_id uuid NOT NULL REFERENCES posts(id) ON DELETE CASCADE,
  kind text NOT NULL CHECK (kind IN ('image','video','file')),
  url text NOT NULL,
  alt_text text,
  position int NOT NULL DEFAULT 0
);
CREATE INDEX idx_pm_post ON post_media(post_id);
CREATE TABLE likes (
  post_id uuid NOT NULL REFERENCES posts(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (post_id, user_id)
);
CREATE TABLE saved_posts (
  post_id uuid NOT NULL REFERENCES posts(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (post_id, user_id)
);
CREATE TABLE comments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  post_id uuid NOT NULL REFERENCES posts(id) ON DELETE CASCADE,
  parent_id uuid REFERENCES comments(id) ON DELETE CASCADE,
  author_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  body text NOT NULL CHECK (char_length(body) BETWEEN 1 AND 2000),
  is_removed boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX idx_comments_post ON comments(post_id, created_at);
CREATE TABLE comment_likes (
  comment_id uuid NOT NULL REFERENCES comments(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  PRIMARY KEY (comment_id, user_id)
);

-- ============ MENSAGENS ============
CREATE TABLE conversations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  is_group boolean NOT NULL DEFAULT false,
  title text,
  created_by uuid REFERENCES users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  last_message_at timestamptz
);
CREATE TABLE conversation_members (
  conversation_id uuid NOT NULL REFERENCES conversations(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  last_read_at timestamptz,
  muted boolean NOT NULL DEFAULT false,
  archived boolean NOT NULL DEFAULT false,
  joined_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (conversation_id, user_id)
);
CREATE INDEX idx_convm_user ON conversation_members(user_id);
CREATE TABLE messages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  conversation_id uuid NOT NULL REFERENCES conversations(id) ON DELETE CASCADE,
  sender_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  reply_to_id uuid REFERENCES messages(id) ON DELETE SET NULL,
  body text,
  attachment_url text,
  attachment_kind text CHECK (attachment_kind IN ('image','video','file','link')),
  shared_post_id uuid REFERENCES posts(id) ON DELETE SET NULL,
  shared_project_id uuid REFERENCES projects(id) ON DELETE SET NULL,
  shared_event_id uuid REFERENCES events(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  CHECK (body IS NOT NULL OR attachment_url IS NOT NULL OR shared_post_id IS NOT NULL OR shared_project_id IS NOT NULL OR shared_event_id IS NOT NULL)
);
CREATE INDEX idx_messages_conv ON messages(conversation_id, created_at DESC);

-- ============ ATIVIDADES E AVISOS ============
CREATE TABLE activities (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  classroom_id uuid NOT NULL REFERENCES classrooms(id) ON DELETE CASCADE,
  title text NOT NULL,
  description text,
  instructions text,
  subject text,
  max_score numeric(6,2),
  published_at timestamptz NOT NULL DEFAULT now(),
  due_at timestamptz,
  allow_resubmit boolean NOT NULL DEFAULT true,
  attachments jsonb NOT NULL DEFAULT '[]',
  created_by uuid REFERENCES users(id) ON DELETE SET NULL
);
CREATE INDEX idx_activities_room ON activities(classroom_id, due_at);
CREATE TABLE activity_submissions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  activity_id uuid NOT NULL REFERENCES activities(id) ON DELETE CASCADE,
  student_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  status activity_status NOT NULL DEFAULT 'pending',
  answer_text text,
  links jsonb NOT NULL DEFAULT '[]',
  files jsonb NOT NULL DEFAULT '[]',
  submitted_at timestamptz,
  score numeric(6,2),
  feedback text,
  graded_by uuid REFERENCES users(id) ON DELETE SET NULL,
  graded_at timestamptz,
  UNIQUE (activity_id, student_id)
);
CREATE TABLE announcements (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  author_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  title text NOT NULL,
  body text NOT NULL,
  kind text NOT NULL DEFAULT 'institutional' CHECK (kind IN ('institutional','academic','course','class','unit','event','emergency','info')),
  priority announcement_priority NOT NULL DEFAULT 'normal',
  pinned boolean NOT NULL DEFAULT false,
  allow_comments boolean NOT NULL DEFAULT false,
  target_unit_id uuid REFERENCES units(id) ON DELETE CASCADE,
  target_course_id uuid REFERENCES courses(id) ON DELETE CASCADE,
  target_class_id uuid REFERENCES classes(id) ON DELETE CASCADE,
  classroom_id uuid REFERENCES classrooms(id) ON DELETE CASCADE,
  attachments jsonb NOT NULL DEFAULT '[]',
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE announcement_reads (
  announcement_id uuid NOT NULL REFERENCES announcements(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  read_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (announcement_id, user_id)
);

-- ============ NOTIFICAÇÕES ============
CREATE TABLE notifications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  actor_id uuid REFERENCES users(id) ON DELETE SET NULL,
  type notif_type NOT NULL,
  entity_type text,
  entity_id uuid,
  message text,
  read_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX idx_notif_user ON notifications(user_id, created_at DESC);
CREATE INDEX idx_notif_unread ON notifications(user_id) WHERE read_at IS NULL;

-- ============ OPORTUNIDADES E BIBLIOTECA ============
CREATE TABLE opportunities (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title text NOT NULL,
  organization text NOT NULL,
  description text,
  type opportunity_type NOT NULL,
  requirements text,
  location text,
  modality text CHECK (modality IN ('presencial','remoto','hibrido')),
  apply_url text,
  deadline date,
  posted_by uuid REFERENCES users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX idx_opps_type_deadline ON opportunities(type, deadline);
CREATE TABLE saved_opportunities (
  opportunity_id uuid NOT NULL REFERENCES opportunities(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  PRIMARY KEY (opportunity_id, user_id)
);
CREATE TABLE library_files (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  uploader_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  title text NOT NULL,
  description text,
  kind text NOT NULL CHECK (kind IN ('pdf','doc','slides','video','link','guide','tutorial','project','other')),
  url text NOT NULL,
  size_bytes bigint,
  tags text[] NOT NULL DEFAULT '{}',
  course_id uuid REFERENCES courses(id) ON DELETE SET NULL,
  community_id uuid REFERENCES communities(id) ON DELETE SET NULL,
  classroom_id uuid REFERENCES classrooms(id) ON DELETE SET NULL,
  downloads int NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX idx_lib_tags ON library_files USING gin (tags);
CREATE INDEX idx_lib_title_trgm ON library_files USING gin (title gin_trgm_ops);
CREATE TABLE library_favorites (
  file_id uuid NOT NULL REFERENCES library_files(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  PRIMARY KEY (file_id, user_id)
);

-- ============ PRODUTIVIDADE ============
CREATE TABLE notes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  title text NOT NULL,
  body text,
  category text,
  tags text[] NOT NULL DEFAULT '{}',
  favorite boolean NOT NULL DEFAULT false,
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX idx_notes_user ON notes(user_id, updated_at DESC);
CREATE TABLE checklists (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  title text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE checklist_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  checklist_id uuid NOT NULL REFERENCES checklists(id) ON DELETE CASCADE,
  text text NOT NULL,
  done boolean NOT NULL DEFAULT false,
  priority task_priority NOT NULL DEFAULT 'medium',
  due_date date,
  position int NOT NULL DEFAULT 0
);
CREATE TABLE study_sessions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  kind text NOT NULL DEFAULT 'focus' CHECK (kind IN ('focus','short_break','long_break')),
  subject text,
  planned_minutes int NOT NULL CHECK (planned_minutes > 0),
  completed boolean NOT NULL DEFAULT false,
  started_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX idx_study_user ON study_sessions(user_id, started_at DESC);
CREATE TABLE study_plans (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  title text NOT NULL,
  subjects jsonb NOT NULL DEFAULT '[]',   -- [{name, weekly_goal_minutes}]
  goal text,
  starts_on date,
  ends_on date
);
CREATE TABLE personal_files (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  name text NOT NULL,
  folder text,
  url text NOT NULL,
  size_bytes bigint,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- ============ CONQUISTAS ============
CREATE TABLE achievements (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  code text NOT NULL UNIQUE,
  name text NOT NULL,
  description text,
  icon text
);
CREATE TABLE user_achievements (
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  achievement_id uuid NOT NULL REFERENCES achievements(id) ON DELETE CASCADE,
  earned_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, achievement_id)
);

-- ============ MODERAÇÃO E AUDITORIA ============
CREATE TABLE reports (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  reporter_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  target_type report_target NOT NULL,
  target_id uuid NOT NULL,
  reason report_reason NOT NULL,
  details text,
  status report_status NOT NULL DEFAULT 'open',
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX idx_reports_status ON reports(status, created_at);
CREATE TABLE moderation_actions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  report_id uuid REFERENCES reports(id) ON DELETE SET NULL,
  moderator_id uuid NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  action mod_action_type NOT NULL,
  target_user_id uuid REFERENCES users(id) ON DELETE SET NULL,
  note text,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE audit_logs (
  id bigserial PRIMARY KEY,
  actor_id uuid REFERENCES users(id) ON DELETE SET NULL,
  action text NOT NULL,
  entity_type text,
  entity_id uuid,
  meta jsonb NOT NULL DEFAULT '{}',
  ip inet,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX idx_audit_actor ON audit_logs(actor_id, created_at DESC);

-- ============ DADOS INICIAIS ============
INSERT INTO achievements (code, name, description, icon) VALUES
 ('first_post','Primeira publicação','Publicou pela primeira vez no feed','✍️'),
 ('first_project','Primeiro projeto','Criou ou entrou em um projeto','🧩'),
 ('event_goer','Participação em evento','Participou de um evento','🎟️'),
 ('community_contrib','Contribuição em comunidade','Publicou em uma comunidade','👥'),
 ('knowledge_sharer','Compartilhou conhecimento','Enviou material à biblioteca','📚'),
 ('collaborator','Colaboração em projeto','Concluiu uma tarefa em equipe','🤝'),
 ('activities_done','Atividades em dia','Entregou atividades no prazo','✅');
