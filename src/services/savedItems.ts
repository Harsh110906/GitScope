import { supabase } from './supabaseClient';
import { Project } from '../types';
import { RepositoryIntelligenceReport } from '../types/repoIntelligenceTypes';

export type SavedItem =
  | { kind: 'project'; itemId: string; data: Project }
  | { kind: 'idea'; itemId: string; data: null }
  | { kind: 'report'; itemId: string; data: RepositoryIntelligenceReport };

const GUEST_ITEMS_KEY = 'gitscope_saved_items';
const PRE_CHECKS_KEY = 'gitscope_pre_checks';

export const projectItem = (project: Project): SavedItem => ({ kind: 'project', itemId: project.id, data: project });
export const ideaItem = (ideaId: string): SavedItem => ({ kind: 'idea', itemId: ideaId, data: null });
// Report ids change on every run, so a report is saved once per repository.
export const reportItem = (report: RepositoryIntelligenceReport): SavedItem => ({
  kind: 'report', itemId: `${report.owner}/${report.repositoryName}`.toLowerCase(), data: report
});

export const isSameItem = (a: SavedItem, b: SavedItem) => a.kind === b.kind && a.itemId === b.itemId;

function readList<T>(key: string): T[] {
  try {
    const list = JSON.parse(localStorage.getItem(key) || '[]');
    return Array.isArray(list) ? list : [];
  } catch {
    return [];
  }
}

/** Items saved in this browser before signing in. */
export const readGuestItems = () => readList<SavedItem>(GUEST_ITEMS_KEY);
export const writeGuestItems = (items: SavedItem[]) => localStorage.setItem(GUEST_ITEMS_KEY, JSON.stringify(items));

/** Private pre-checks stay in this browser and are never uploaded. */
export const readPreChecks = () => readList<Project>(PRE_CHECKS_KEY);
export const writePreChecks = (checks: Project[]) => localStorage.setItem(PRE_CHECKS_KEY, JSON.stringify(checks));

export async function addSavedItems(userId: string, items: SavedItem[]) {
  const rows = items.map(({ kind, itemId, data }) => ({ user_id: userId, kind, item_id: itemId, data }));
  const { error } = await supabase.from('saved_items')
    .upsert(rows, { onConflict: 'user_id,kind,item_id', ignoreDuplicates: true });
  if (error) throw error;
}

export async function removeSavedItem(userId: string, item: SavedItem) {
  const { error } = await supabase.from('saved_items').delete()
    .match({ user_id: userId, kind: item.kind, item_id: item.itemId });
  if (error) throw error;
}

/** Moves anything saved as a guest into the account, then returns the account's items, newest first. */
export async function loadSavedItems(userId: string): Promise<SavedItem[]> {
  const guestItems = readGuestItems();
  if (guestItems.length) {
    await addSavedItems(userId, guestItems);
    writeGuestItems([]);
  }
  const { data, error } = await supabase.from('saved_items')
    .select('kind, item_id, data').eq('user_id', userId).order('created_at', { ascending: false });
  if (error) throw error;
  return data.map(row => ({ kind: row.kind, itemId: row.item_id, data: row.data }) as SavedItem);
}
