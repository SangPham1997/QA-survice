-- Schema PostgreSQL + Row Level Security (RLS) cho Supabase Auth (Priority Room)
-- Mở Supabase Dashboard > SQL Editor > dán toàn bộ nội dung này rồi bấm Run.
-- Sau đó vào Authentication > Providers > Google để bật đăng nhập Google,
-- và Authentication > URL Configuration để thêm domain Netlify vào Site URL & Redirect URLs.

CREATE TABLE IF NOT EXISTS public.workspaces (
  user_id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE cascade,
  start_date text NOT NULL,
  north_star text NOT NULL DEFAULT '',
  weekly_focus text NOT NULL DEFAULT '',
  next_review text NOT NULL,
  view_json jsonb NOT NULL,
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.tasks (
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE cascade,
  id text NOT NULL,
  p integer NOT NULL CHECK (p BETWEEN 1 AND 4),
  title text NOT NULL,
  note text NOT NULL DEFAULT '',
  category text NOT NULL,
  due_date text NOT NULL DEFAULT '',
  impact integer NOT NULL DEFAULT 3 CHECK (impact BETWEEN 1 AND 5),
  urgency integer NOT NULL DEFAULT 3 CHECK (urgency BETWEEN 1 AND 5),
  status text NOT NULL DEFAULT 'todo' CHECK (status IN ('todo', 'doing', 'done')),
  position integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, id)
);

CREATE TABLE IF NOT EXISTS public.work_logs (
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE cascade,
  id text NOT NULL,
  date text NOT NULL,
  type text NOT NULL CHECK (type IN ('outcome', 'decision', 'unblock', 'improve')),
  title text NOT NULL,
  detail text NOT NULL DEFAULT '',
  impact_note text NOT NULL DEFAULT '',
  hours real NOT NULL DEFAULT 0 CHECK (hours >= 0),
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, id)
);

CREATE TABLE IF NOT EXISTS public.goals (
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE cascade,
  id text NOT NULL,
  title text NOT NULL,
  category text NOT NULL,
  target_date text NOT NULL DEFAULT '',
  color text NOT NULL DEFAULT '#2CE08D',
  position integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, id)
);

CREATE TABLE IF NOT EXISTS public.goal_milestones (
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE cascade,
  id text NOT NULL,
  goal_id text NOT NULL,
  text text NOT NULL,
  done boolean NOT NULL DEFAULT false,
  position integer NOT NULL DEFAULT 0,
  PRIMARY KEY (user_id, id),
  FOREIGN KEY (user_id, goal_id) REFERENCES public.goals(user_id, id) ON DELETE cascade
);

CREATE TABLE IF NOT EXISTS public.weekly_reviews (
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE cascade,
  id text NOT NULL,
  text text NOT NULL,
  done boolean NOT NULL DEFAULT false,
  position integer NOT NULL DEFAULT 0,
  PRIMARY KEY (user_id, id)
);

-- Bật Row Level Security trên toàn bộ bảng
ALTER TABLE public.workspaces ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.tasks ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.work_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.goals ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.goal_milestones ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.weekly_reviews ENABLE ROW LEVEL SECURITY;

-- Mỗi người dùng chỉ đọc/ghi được đúng dữ liệu của chính họ (auth.uid() = user_id)
DROP POLICY IF EXISTS "workspaces_owner_all" ON public.workspaces;
CREATE POLICY "workspaces_owner_all" ON public.workspaces
  FOR ALL TO authenticated
  USING ((select auth.uid()) = user_id)
  WITH CHECK ((select auth.uid()) = user_id);

DROP POLICY IF EXISTS "tasks_owner_all" ON public.tasks;
CREATE POLICY "tasks_owner_all" ON public.tasks
  FOR ALL TO authenticated
  USING ((select auth.uid()) = user_id)
  WITH CHECK ((select auth.uid()) = user_id);

DROP POLICY IF EXISTS "work_logs_owner_all" ON public.work_logs;
CREATE POLICY "work_logs_owner_all" ON public.work_logs
  FOR ALL TO authenticated
  USING ((select auth.uid()) = user_id)
  WITH CHECK ((select auth.uid()) = user_id);

DROP POLICY IF EXISTS "goals_owner_all" ON public.goals;
CREATE POLICY "goals_owner_all" ON public.goals
  FOR ALL TO authenticated
  USING ((select auth.uid()) = user_id)
  WITH CHECK ((select auth.uid()) = user_id);

DROP POLICY IF EXISTS "goal_milestones_owner_all" ON public.goal_milestones;
CREATE POLICY "goal_milestones_owner_all" ON public.goal_milestones
  FOR ALL TO authenticated
  USING ((select auth.uid()) = user_id)
  WITH CHECK ((select auth.uid()) = user_id);

DROP POLICY IF EXISTS "weekly_reviews_owner_all" ON public.weekly_reviews;
CREATE POLICY "weekly_reviews_owner_all" ON public.weekly_reviews
  FOR ALL TO authenticated
  USING ((select auth.uid()) = user_id)
  WITH CHECK ((select auth.uid()) = user_id);

-- Đảm bảo role authenticated có quyền thao tác (vẫn bị lọc chặt bởi RLS phía trên)
GRANT USAGE ON SCHEMA public TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON
  public.workspaces,
  public.tasks,
  public.work_logs,
  public.goals,
  public.goal_milestones,
  public.weekly_reviews
TO authenticated;

