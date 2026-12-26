import { supabase } from './supabase';
import {
  VALID_LOG_TYPES,
  VALID_STATUSES,
  cleanCategory,
  sanitizeWorkspaceState,
} from './sanitize-workspace';
import type {
  LogType,
  Priority,
  PriorityRoomState,
  ScoreLevel,
  TaskStatus,
  ViewPreferences,
} from '../types';

async function pruneRemovedIds(
  table: 'tasks' | 'work_logs' | 'goals' | 'goal_milestones' | 'weekly_reviews',
  userId: string,
  keepIds: Set<string>,
) {
  if (!supabase) return;
  const { data, error } = await supabase
    .from(table)
    .select('id')
    .eq('user_id', userId);
  if (error) throw error;

  const toDelete = (data ?? [])
    .map((row) => String((row as { id: string }).id))
    .filter((id) => !keepIds.has(id));

  if (!toDelete.length) return;
  const { error: delError } = await supabase
    .from(table)
    .delete()
    .eq('user_id', userId)
    .in('id', toDelete);
  if (delError) throw delError;
}

export async function loadSupabaseWorkspace(
  userId: string,
): Promise<PriorityRoomState | null> {
  if (!supabase) return null;

  const { data: ws, error: wsError } = await supabase
    .from('workspaces')
    .select('start_date, north_star, weekly_focus, next_review, view_json')
    .eq('user_id', userId)
    .maybeSingle();

  if (wsError) throw wsError;
  if (!ws) return null;

  const [tasksRes, logsRes, goalsRes, msRes, reviewsRes] = await Promise.all([
    supabase
      .from('tasks')
      .select('id, p, title, note, category, due_date, impact, urgency, status, position')
      .eq('user_id', userId)
      .order('position', { ascending: true }),
    supabase
      .from('work_logs')
      .select('id, date, type, title, detail, impact_note, hours, created_at')
      .eq('user_id', userId)
      .order('date', { ascending: false })
      .order('created_at', { ascending: false }),
    supabase
      .from('goals')
      .select('id, title, category, target_date, color, position')
      .eq('user_id', userId)
      .order('position', { ascending: true }),
    supabase
      .from('goal_milestones')
      .select('id, goal_id, text, done, position')
      .eq('user_id', userId)
      .order('position', { ascending: true }),
    supabase
      .from('weekly_reviews')
      .select('id, text, done, position')
      .eq('user_id', userId)
      .order('position', { ascending: true }),
  ]);

  if (tasksRes.error) throw tasksRes.error;
  if (logsRes.error) throw logsRes.error;
  if (goalsRes.error) throw goalsRes.error;
  if (msRes.error) throw msRes.error;
  if (reviewsRes.error) throw reviewsRes.error;

  const msByGoal = new Map<string, Array<{ id: string; text: string; done: boolean }>>();
  for (const ms of msRes.data ?? []) {
    const goalId = String(ms.goal_id);
    const list = msByGoal.get(goalId) ?? [];
    list.push({
      id: String(ms.id),
      text: String(ms.text),
      done: Boolean(ms.done),
    });
    msByGoal.set(goalId, list);
  }

  return {
    v: 1,
    startDate: String(ws.start_date),
    northStar: String(ws.north_star ?? ''),
    weeklyFocus: String(ws.weekly_focus ?? ''),
    nextReview: String(ws.next_review),
    view: ws.view_json as ViewPreferences,
    tasks: (tasksRes.data ?? []).map((t) => ({
      id: String(t.id),
      p: Math.min(4, Math.max(1, Number(t.p) || 2)) as Priority,
      title: String(t.title),
      note: String(t.note ?? ''),
      category: cleanCategory(t.category),
      dueDate: String(t.due_date ?? ''),
      impact: Math.min(5, Math.max(1, Number(t.impact) || 3)) as ScoreLevel,
      urgency: Math.min(5, Math.max(1, Number(t.urgency) || 3)) as ScoreLevel,
      status: VALID_STATUSES.has(t.status as TaskStatus)
        ? (t.status as TaskStatus)
        : 'todo',
    })),
    logs: (logsRes.data ?? []).map((l) => ({
      id: String(l.id),
      date: String(l.date),
      type: VALID_LOG_TYPES.has(l.type as LogType)
        ? (l.type as LogType)
        : 'outcome',
      title: String(l.title),
      detail: String(l.detail ?? ''),
      impactNote: String(l.impact_note ?? ''),
      hours: Number(l.hours) || 0,
    })),
    goals: (goalsRes.data ?? []).map((g) => ({
      id: String(g.id),
      title: String(g.title),
      category: cleanCategory(g.category),
      targetDate: String(g.target_date ?? ''),
      color: String(g.color ?? '#2CE08D'),
      milestones: msByGoal.get(String(g.id)) ?? [],
    })),
    weeklyReview: (reviewsRes.data ?? []).map((r) => ({
      id: String(r.id),
      text: String(r.text),
      done: Boolean(r.done),
    })),
  };
}

export async function saveSupabaseWorkspace(
  userId: string,
  rawState: PriorityRoomState,
): Promise<void> {
  if (!supabase) {
    throw new Error('Chưa cấu hình kết nối Supabase.');
  }
  const data = sanitizeWorkspaceState(rawState);
  if (!data) {
    throw new Error('Dữ liệu lưu không hợp lệ.');
  }

  const { error: wsError } = await supabase.from('workspaces').upsert(
    {
      user_id: userId,
      start_date: data.startDate,
      north_star: data.northStar,
      weekly_focus: data.weeklyFocus,
      next_review: data.nextReview,
      view_json: data.view,
      updated_at: new Date().toISOString(),
    },
    { onConflict: 'user_id' },
  );
  if (wsError) throw wsError;

  // Upsert tasks & prune deleted
  if (data.tasks.length) {
    const { error } = await supabase.from('tasks').upsert(
      data.tasks.map((t, idx) => ({
        user_id: userId,
        id: t.id,
        p: t.p,
        title: t.title,
        note: t.note,
        category: t.category,
        due_date: t.dueDate,
        impact: t.impact,
        urgency: t.urgency,
        status: t.status,
        position: idx,
      })),
      { onConflict: 'user_id,id' },
    );
    if (error) throw error;
  }
  await pruneRemovedIds('tasks', userId, new Set(data.tasks.map((t) => t.id)));

  // Upsert work logs & prune deleted
  if (data.logs.length) {
    const { error } = await supabase.from('work_logs').upsert(
      data.logs.map((l) => ({
        user_id: userId,
        id: l.id,
        date: l.date,
        type: l.type,
        title: l.title,
        detail: l.detail,
        impact_note: l.impactNote,
        hours: l.hours,
      })),
      { onConflict: 'user_id,id' },
    );
    if (error) throw error;
  }
  await pruneRemovedIds('work_logs', userId, new Set(data.logs.map((l) => l.id)));

  // Upsert goals BEFORE milestones (FK order)
  if (data.goals.length) {
    const { error } = await supabase.from('goals').upsert(
      data.goals.map((g, idx) => ({
        user_id: userId,
        id: g.id,
        title: g.title,
        category: g.category,
        target_date: g.targetDate,
        color: g.color,
        position: idx,
      })),
      { onConflict: 'user_id,id' },
    );
    if (error) throw error;
  }

  const msRows = data.goals.flatMap((g) =>
    g.milestones.map((m, mIdx) => ({
      user_id: userId,
      id: m.id,
      goal_id: g.id,
      text: m.text,
      done: m.done,
      position: mIdx,
    })),
  );
  if (msRows.length) {
    const { error } = await supabase
      .from('goal_milestones')
      .upsert(msRows, { onConflict: 'user_id,id' });
    if (error) throw error;
  }
  await pruneRemovedIds('goal_milestones', userId, new Set(msRows.map((m) => m.id)));
  await pruneRemovedIds('goals', userId, new Set(data.goals.map((g) => g.id)));

  // Upsert weekly reviews & prune deleted
  if (data.weeklyReview.length) {
    const { error } = await supabase.from('weekly_reviews').upsert(
      data.weeklyReview.map((r, idx) => ({
        user_id: userId,
        id: r.id,
        text: r.text,
        done: r.done,
        position: idx,
      })),
      { onConflict: 'user_id,id' },
    );
    if (error) throw error;
  }
  await pruneRemovedIds(
    'weekly_reviews',
    userId,
    new Set(data.weeklyReview.map((r) => r.id)),
  );
}
