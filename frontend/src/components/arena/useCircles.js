import { useCallback, useEffect, useState } from 'react';
import { useStore } from '../../store/useStore';
import { CIRCLE_EVENT, cachedCircles, loadCircles, shareMyDays } from '../../utils/circle';

/** The user's circles: the saved copy at once, then the latest from the server. */
export function useCircles() {
  const user = useStore((s) => s.authSession)?.user;
  const userId = user && !user.is_anonymous ? user.id : null;
  const [circles, setCircles] = useState(() => cachedCircles(userId));
  const [error, setError] = useState(null);

  const refresh = useCallback(async () => {
    if (!userId) return;
    if (cachedCircles(userId)?.length) await shareMyDays();
    const res = await loadCircles(userId);
    setError(res.error || null);
  }, [userId]);

  useEffect(() => {
    const read = () => setCircles(cachedCircles(userId));
    read();
    window.addEventListener(CIRCLE_EVENT, read);
    const onShow = () => { if (document.visibilityState === 'visible') refresh(); };
    document.addEventListener('visibilitychange', onShow);
    refresh();
    return () => { window.removeEventListener(CIRCLE_EVENT, read); document.removeEventListener('visibilitychange', onShow); };
  }, [userId, refresh]);

  return { signedIn: Boolean(userId), userName: user?.user_metadata?.full_name || user?.user_metadata?.name || '', circles, error, refresh };
}
