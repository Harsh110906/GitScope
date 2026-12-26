import { useCallback, useEffect, useRef, useState } from 'react';
import {
  SavedItem, addSavedItems, isSameItem, loadSavedItems, readGuestItems, removeSavedItem, writeGuestItems
} from '../services/savedItems';

/** Saved projects, ideas and reports: in the account when signed in, in this browser otherwise. */
export function useSavedItems(userId: string) {
  const [items, setItemsState] = useState<SavedItem[]>(readGuestItems);
  const [error, setError] = useState('');
  const itemsRef = useRef(items);
  const loadedFor = useRef(''); // Account whose items are loaded, '' for a guest
  const queue = useRef<Promise<void>>(Promise.resolve()); // Keeps quick save and unsave clicks in order

  const setItems = (next: SavedItem[]) => {
    itemsRef.current = next;
    setItemsState(next);
  };

  const load = useCallback(async (isCurrent: () => boolean = () => true) => {
    setError('');
    try {
      const loaded = await loadSavedItems(userId);
      if (!isCurrent()) return;
      loadedFor.current = userId;
      setItems(loaded);
    } catch (err) {
      console.error('Could not load saved items:', err);
      if (isCurrent()) setError('Could not load your saved items.');
    }
  }, [userId]);

  useEffect(() => {
    setItems(readGuestItems());
    setError('');
    loadedFor.current = '';
    if (!userId) return;
    let current = true;
    load(() => current);
    return () => { current = false; };
  }, [userId, load]);

  const toggle = (item: SavedItem) => {
    const before = itemsRef.current;
    const wasSaved = before.some(i => isSameItem(i, item));
    const next = wasSaved ? before.filter(i => !isSameItem(i, item)) : [item, ...before];

    if (!userId) {
      try {
        writeGuestItems(next);
        setItems(next);
        setError('');
      } catch {
        setError('Could not save: this browser is out of storage space or blocks it.');
      }
      return;
    }

    if (loadedFor.current !== userId) {
      setError('Your saved items have not loaded yet. Please try again.');
      return;
    }

    setItems(next);
    setError('');
    queue.current = queue.current.then(async () => {
      try {
        await (wasSaved ? removeSavedItem(userId, item) : addSavedItems(userId, [item]));
      } catch (err) {
        console.error('Could not update saved items:', err);
        if (loadedFor.current !== userId) return;
        await load(); // Show what is really stored
        setError(wasSaved ? 'Could not remove that item. Please try again.' : 'Could not save that item. Please try again.');
      }
    });
  };

  return { items, toggle, error, retry: () => load(), dismissError: () => setError('') };
}
