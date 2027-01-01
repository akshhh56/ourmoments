import { createClient } from '@supabase/supabase-js';

const supabaseUrl = process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL;
const supabaseKey =
  process.env.SUPABASE_SERVICE_ROLE_KEY ||
  process.env.SUPABASE_KEY ||
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

const supabase = createClient(supabaseUrl, supabaseKey);

const ALLOWED_USERS = new Set(['Aksh', 'Pari']);
const ALLOWED_THEMES = new Set(['2027', 'morning', 'evening', 'night']);

export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET,POST,OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  if (req.method === 'OPTIONS') return res.status(200).end();

  if (!supabaseUrl || !supabaseKey) {
    return res.status(500).json({ error: 'Missing SUPABASE_URL or SUPABASE_KEY' });
  }

  const action = String(req.query?.action || req.body?.action || '');

  try {
    if ((action === 'verify' || action === 'verify-pin') && req.method === 'POST') {
      const rawPin = req.body?.passcode ?? req.body?.pin ?? '';
      const passcode = String(rawPin).trim();
      if (!passcode) return res.status(400).json({ ok: false, error: 'Missing passcode' });

      const { data, error } = await supabase
        .from('app_settings')
        .select('setting_value')
        .eq('setting_key', 'passcode')
        .maybeSingle();
      if (error) throw error;

      const ok = Boolean(data && String(data.setting_value).trim() === passcode);
      return res.status(ok ? 200 : 401).json({ ok });
    }

    if (action === 'save_theme' && req.method === 'POST') {
      const theme = String(req.body?.theme || '');
      if (!ALLOWED_THEMES.has(theme)) return res.status(400).json({ error: 'Invalid theme' });
      const { error } = await supabase
        .from('app_settings')
        .upsert({ setting_key: 'theme', setting_value: theme }, { onConflict: 'setting_key' });
      if (error) throw error;
      return res.status(200).json({ ok: true, theme });
    }

    if (action === 'save_bg_photo' && req.method === 'POST') {
      const bgPhoto = String(req.body?.bg_photo || '');
      if (bgPhoto && !bgPhoto.startsWith('data:image/')) {
        return res.status(400).json({ error: 'Invalid image data' });
      }
      const { error } = await supabase
        .from('app_settings')
        .upsert({ setting_key: 'bg_photo', setting_value: bgPhoto }, { onConflict: 'setting_key' });
      if (error) throw error;
      return res.status(200).json({ ok: true, hasPhoto: Boolean(bgPhoto) });
    }

    if (action === 'dashboard' && req.method === 'GET') {
      const user = ALLOWED_USERS.has(req.query.user) ? req.query.user : 'Aksh';
      const [moments, letters, gifts, statuses, comments, unreadMiss, allMiss, settingsRows] = await Promise.all([
        supabase.from('moments').select('*').order('moment_date', { ascending: false }).order('id', { ascending: false }),
        supabase.from('letters').select('*').order('created_at', { ascending: false }),
        supabase.from('gifts').select('*').order('gift_date', { ascending: false }).order('id', { ascending: false }),
        supabase.from('user_status').select('*'),
        supabase.from('comments').select('*').order('created_at', { ascending: true }),
        supabase.from('miss_you_events')
          .select('*')
          .eq('receiver', user)
          .neq('sender', user)
          .eq('is_seen', false),
        supabase.from('miss_you_events').select('sender, tap_count'),
        supabase.from('app_settings').select('setting_key, setting_value').in('setting_key', ['theme', 'bg_photo'])
      ]);

      const totals = { Aksh: 0, Pari: 0 };
      for (const row of allMiss.data || []) {
        if (ALLOWED_USERS.has(row.sender)) totals[row.sender] += Number(row.tap_count) || 0;
      }

      const settingsMap = new Map((settingsRows.data || []).map((r) => [r.setting_key, r.setting_value]));
      const rawTheme = settingsMap.get('theme');
      const theme = ALLOWED_THEMES.has(rawTheme) ? rawTheme : '2027';
      const bgPhoto = String(settingsMap.get('bg_photo') || '');

      return res.status(200).json({
        moments: moments.data || [],
        letters: letters.data || [],
        gifts: gifts.data || [],
        statuses: statuses.data || [],
        comments: comments.data || [],
        unreadMiss: unreadMiss.data || [],
        missTotals: totals,
        theme,
        bgPhoto
      });
    }

    if (action === 'presence' && req.method === 'POST') {
      const { user, is_online } = req.body || {};
      if (!ALLOWED_USERS.has(user)) return res.status(400).json({ error: 'Invalid user' });
      const { error } = await supabase
        .from('user_status')
        .upsert({ user_name: user, is_online: Boolean(is_online), last_seen: new Date().toISOString() }, { onConflict: 'user_name' });
      if (error) throw error;
      return res.status(200).json({ ok: true });
    }

    if (action === 'save_mood' && req.method === 'POST') {
      const { user, mood } = req.body || {};
      if (!ALLOWED_USERS.has(user)) return res.status(400).json({ error: 'Invalid user' });
      const safeMood = String(mood || '').slice(0, 25);
      const { error } = await supabase
        .from('user_status')
        .upsert({ user_name: user, mood: safeMood, is_online: true, last_seen: new Date().toISOString(), updated_at: new Date().toISOString() }, { onConflict: 'user_name' });
      if (error) throw error;
      return res.status(200).json({ ok: true });
    }

    if (action === 'miss' && req.method === 'POST') {
      const sender = req.body?.sender;
      if (!ALLOWED_USERS.has(sender)) return res.status(400).json({ error: 'Missing sender' });
      const receiver = sender === 'Aksh' ? 'Pari' : 'Aksh';
      const safeCount = Math.min(999, Math.max(1, parseInt(req.body?.count ?? req.body?.amount, 10) || 1));
      const { error } = await supabase.from('miss_you_events').insert({ sender, receiver, tap_count: safeCount, is_seen: false });
      if (error) throw error;
      return res.status(200).json({ ok: true, saved: safeCount, receiver });
    }

    if (action === 'mark_seen' && req.method === 'POST') {
      const { user } = req.body || {};
      if (!ALLOWED_USERS.has(user)) return res.status(400).json({ error: 'Invalid user' });
      const { error } = await supabase.from('miss_you_events').update({ is_seen: true }).eq('receiver', user).neq('sender', user).eq('is_seen', false);
      if (error) throw error;
      return res.status(200).json({ ok: true });
    }

    if (action === 'add_moment' && req.method === 'POST') {
      const { title, description, moment_date, moment_time, photos, added_by } = req.body || {};
      const safePhotos = Array.isArray(photos) ? photos : [];
      const { error } = await supabase.from('moments').insert({
        title, description: description || null, moment_date, moment_time: moment_time || null, photos: safePhotos, image_url: safePhotos[0] || null, added_by
      });
      if (error) throw error;
      return res.status(200).json({ ok: true });
    }

    if (action === 'edit_moment' && req.method === 'POST') {
      const { id, title, description, moment_date, moment_time, photos } = req.body || {};
      if (!id) return res.status(400).json({ error: 'Missing id' });
      const safePhotos = Array.isArray(photos) ? photos : [];
      const { error } = await supabase.from('moments').update({
        title, description: description || null, moment_date, moment_time: moment_time || null, photos: safePhotos, image_url: safePhotos[0] || null, is_edited: true, updated_at: new Date().toISOString()
      }).eq('id', id);
      if (error) throw error;
      return res.status(200).json({ ok: true });
    }

    if (action === 'delete_moment' && req.method === 'POST') {
      const { id } = req.body || {};
      if (!id) return res.status(400).json({ error: 'Missing id' });
      await supabase.from('comments').delete().eq('item_type', 'moment').eq('item_id', id);
      const { error } = await supabase.from('moments').delete().eq('id', id);
      if (error) throw error;
      return res.status(200).json({ ok: true });
    }

    if (action === 'add_gift' && req.method === 'POST') {
      const { gift_name, given_by, received_by, occasion, gift_date, notes, photos } = req.body || {};
      const safePhotos = Array.isArray(photos) ? photos : [];
      const { error } = await supabase.from('gifts').insert({
        gift_name, given_by, received_by, occasion: occasion || null, gift_date, notes: notes || null, photos: safePhotos, image_url: safePhotos[0] || null
      });
      if (error) throw error;
      return res.status(200).json({ ok: true });
    }

    if (action === 'edit_gift' && req.method === 'POST') {
      const { id, gift_name, occasion, gift_date, notes, photos } = req.body || {};
      if (!id) return res.status(400).json({ error: 'Missing id' });
      const safePhotos = Array.isArray(photos) ? photos : [];
      const { error } = await supabase.from('gifts').update({
        gift_name, occasion: occasion || null, gift_date, notes: notes || null, photos: safePhotos, image_url: safePhotos[0] || null, is_edited: true, updated_at: new Date().toISOString()
      }).eq('id', id);
      if (error) throw error;
      return res.status(200).json({ ok: true });
    }

    if (action === 'delete_gift' && req.method === 'POST') {
      const { id } = req.body || {};
      if (!id) return res.status(400).json({ error: 'Missing id' });
      await supabase.from('comments').delete().eq('item_type', 'gift').eq('item_id', id);
      const { error } = await supabase.from('gifts').delete().eq('id', id);
      if (error) throw error;
      return res.status(200).json({ ok: true });
    }

    if (action === 'add_comment' && req.method === 'POST') {
      const { item_type, item_id, author, text } = req.body || {};
      if (!item_type || !item_id || !author || !text) return res.status(400).json({ error: 'Missing comment fields' });
      const { data, error } = await supabase.from('comments').insert({ item_type, item_id, author, text: String(text).trim() }).select().single();
      if (error) throw error;
      return res.status(200).json({ ok: true, comment: data });
    }

    if (action === 'add_letter' && req.method === 'POST') {
      const { error } = await supabase.from('letters').insert(req.body || {});
      if (error) throw error;
      return res.status(200).json({ ok: true });
    }

    if (action === 'edit_letter' && req.method === 'POST') {
      const { id, title, open_when_tag, content } = req.body || {};
      if (!id) return res.status(400).json({ error: 'Missing id' });
      const { error } = await supabase.from('letters').update({
        title, open_when_tag: open_when_tag || null, content, is_edited: true, updated_at: new Date().toISOString()
      }).eq('id', id);
      if (error) throw error;
      return res.status(200).json({ ok: true });
    }

    if (action === 'delete_letter' && req.method === 'POST') {
      const { id } = req.body || {};
      if (!id) return res.status(400).json({ error: 'Missing id' });
      const { error } = await supabase.from('letters').delete().eq('id', id);
      if (error) throw error;
      return res.status(200).json({ ok: true });
    }

    if (action === 'update_passcode' && req.method === 'POST') {
      const passcode = String(req.body?.passcode || '').trim();
      if (!passcode) return res.status(400).json({ error: 'Missing passcode' });
      const { error } = await supabase.from('app_settings').upsert({ setting_key: 'passcode', setting_value: passcode });
      if (error) throw error;
      return res.status(200).json({ ok: true });
    }

    if (action === 'games_data' && req.method === 'GET') {
      const [entries, scores, boards, websites] = await Promise.all([
        supabase.from('game_entries').select('*').order('created_at', { ascending: false }),
        supabase.from('game_scores').select('*'),
        supabase.from('game_boards').select('*'),
        supabase.from('websites').select('*').order('created_at', { ascending: false })
      ]);
      return res.status(200).json({
        entries: entries.data || [],
        scores: scores.data || [],
        boards: boards.data || [],
        websites: websites.data || []
      });
    }

    if (action === 'add_game_entry' && req.method === 'POST') {
      const { game_type, payload, created_by } = req.body || {};
      const { data, error } = await supabase.from('game_entries').insert({ game_type, payload, created_by }).select().single();
      if (error) throw error;
      return res.status(200).json({ ok: true, entry: data });
    }

    if (action === 'update_game_entry' && req.method === 'POST') {
      const { id, payload } = req.body || {};
      if (!id) return res.status(400).json({ error: 'Missing id' });
      const { error } = await supabase.from('game_entries').update({ payload }).eq('id', id);
      if (error) throw error;
      return res.status(200).json({ ok: true });
    }

    if (action === 'save_board' && req.method === 'POST') {
      const { game_key, board, turn, winner } = req.body || {};
      const { error } = await supabase.from('game_boards').upsert({ game_key, board, turn, winner: winner || null, updated_at: new Date().toISOString() });
      if (error) throw error;
      return res.status(200).json({ ok: true });
    }

    if (action === 'bump_score' && req.method === 'POST') {
      const { user, delta } = req.body || {};
      if (!ALLOWED_USERS.has(user)) return res.status(400).json({ error: 'Invalid user' });
      const { data: row } = await supabase.from('game_scores').select('*').eq('user_name', user).maybeSingle();
      const today = new Date().toISOString().split('T')[0];
      const nextScore = (row?.score || 0) + (parseInt(delta, 10) || 1);
      const nextStreak = row?.last_played === today ? (row?.streak || 1) : (row?.streak || 0) + 1;
      const { error } = await supabase.from('game_scores').upsert({ user_name: user, score: nextScore, streak: nextStreak, last_played: today });
      if (error) throw error;
      return res.status(200).json({ ok: true, score: nextScore, streak: nextStreak });
    }

    if (action === 'add_website' && req.method === 'POST') {
      const { title, description, url, icon, added_by } = req.body || {};
      if (!/^https?:\/\//i.test(url || '')) return res.status(400).json({ error: 'URL must start with http:// or https://' });
      const { error } = await supabase.from('websites').insert({ title, description: description || null, url, icon: icon || '🌐', added_by });
      if (error) throw error;
      return res.status(200).json({ ok: true });
    }

    if (action === 'delete_website' && req.method === 'POST') {
      const { id } = req.body || {};
      if (!id) return res.status(400).json({ error: 'Missing id' });
      const { error } = await supabase.from('websites').delete().eq('id', id);
      if (error) throw error;
      return res.status(200).json({ ok: true });
    }

    return res.status(400).json({ error: 'Unknown action' });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ error: err.message || 'Database error' });
  }
}
