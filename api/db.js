import { createClient } from '@supabase/supabase-js';

const supabase = createClient(
  process.env.SUPABASE_URL,
  process.env.SUPABASE_KEY
);

export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET,POST,OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  if (req.method === 'OPTIONS') return res.status(200).end();

  const { action } = req.query;

  try {
    // 1. Verify passcode
    if (action === 'verify' && req.method === 'POST') {
      const { passcode } = req.body;
      const { data, error } = await supabase
        .from('app_settings')
        .select('setting_value')
        .eq('setting_key', 'passcode')
        .single();
      if (error) throw error;
      return res.status(200).json({ ok: data.setting_value === String(passcode) });
    }

    // 2. Dashboard (all core data + comments + presence)
    if (action === 'dashboard' && req.method === 'GET') {
      const user = req.query.user || 'Aksh';
      const [moments, letters, gifts, statuses, comments, unreadMiss] = await Promise.all([
        supabase.from('moments').select('*').order('moment_date', { ascending: false }).order('id', { ascending: false }),
        supabase.from('letters').select('*').order('created_at', { ascending: false }),
        supabase.from('gifts').select('*').order('gift_date', { ascending: false }).order('id', { ascending: false }),
        supabase.from('user_status').select('*'),
        supabase.from('comments').select('*').order('created_at', { ascending: true }),
        supabase.from('miss_you_events')
          .select('*')
          .eq('receiver', user)
          .neq('sender', user)
          .eq('is_seen', false)
      ]);
      return res.status(200).json({
        moments: moments.data || [],
        letters: letters.data || [],
        gifts: gifts.data || [],
        statuses: statuses.data || [],
        comments: comments.data || [],
        unreadMiss: unreadMiss.data || []
      });
    }

    // 3. Presence heartbeat (Snapchat-style online & last seen)
    if (action === 'presence' && req.method === 'POST') {
      const { user, is_online } = req.body;
      if (!user) return res.status(400).json({ error: 'Missing user' });
      const { error } = await supabase
        .from('user_status')
        .upsert({
          user_name: user,
          is_online: Boolean(is_online),
          last_seen: new Date().toISOString()
        }, { onConflict: 'user_name' });
      if (error) throw error;
      return res.status(200).json({ ok: true });
    }

    // 4. Custom mood (max 25 chars)
    if (action === 'save_mood' && req.method === 'POST') {
      const { user, mood } = req.body;
      const safeMood = String(mood || '').slice(0, 25);
      const { error } = await supabase
        .from('user_status')
        .upsert({
          user_name: user,
          mood: safeMood,
          is_online: true,
          last_seen: new Date().toISOString(),
          updated_at: new Date().toISOString()
        }, { onConflict: 'user_name' });
      if (error) throw error;
      return res.status(200).json({ ok: true });
    }

    // 5. "I miss you" spam batch (up to 999)
    if (action === 'miss' && req.method === 'POST') {
      const { sender, count } = req.body;
      if (!sender) return res.status(400).json({ error: 'Missing sender' });
      const receiver = sender === 'Aksh' ? 'Pari' : 'Aksh';
      const safeCount = Math.min(999, Math.max(1, parseInt(count, 10) || 1));
      const { error } = await supabase.from('miss_you_events').insert({
        sender,
        receiver,
        tap_count: safeCount,
        is_seen: false
      });
      if (error) throw error;
      return res.status(200).json({ ok: true, saved: safeCount, receiver });
    }

    if (action === 'mark_seen' && req.method === 'POST') {
      const { user } = req.body;
      const { error } = await supabase
        .from('miss_you_events')
        .update({ is_seen: true })
        .eq('receiver', user)
        .neq('sender', user)
        .eq('is_seen', false);
      if (error) throw error;
      return res.status(200).json({ ok: true });
    }

    // 6. Moments CRUD (multi-photo)
    if (action === 'add_moment' && req.method === 'POST') {
      const { title, description, moment_date, moment_time, photos, added_by } = req.body;
      const safePhotos = Array.isArray(photos) ? photos : [];
      const { error } = await supabase.from('moments').insert({
        title,
        description: description || null,
        moment_date,
        moment_time: moment_time || null,
        photos: safePhotos,
        image_url: safePhotos[0] || null,
        added_by
      });
      if (error) throw error;
      return res.status(200).json({ ok: true });
    }

    if (action === 'edit_moment' && req.method === 'POST') {
      const { id, title, description, moment_date, moment_time, photos } = req.body;
      const safePhotos = Array.isArray(photos) ? photos : [];
      const { error } = await supabase.from('moments').update({
        title,
        description: description || null,
        moment_date,
        moment_time: moment_time || null,
        photos: safePhotos,
        image_url: safePhotos[0] || null,
        is_edited: true,
        updated_at: new Date().toISOString()
      }).eq('id', id);
      if (error) throw error;
      return res.status(200).json({ ok: true });
    }

    if (action === 'delete_moment' && req.method === 'POST') {
      const { id } = req.body;
      await supabase.from('comments').delete().eq('item_type', 'moment').eq('item_id', id);
      const { error } = await supabase.from('moments').delete().eq('id', id);
      if (error) throw error;
      return res.status(200).json({ ok: true });
    }

    // 7. Gifts CRUD (multi-photo)
    if (action === 'add_gift' && req.method === 'POST') {
      const { gift_name, given_by, received_by, occasion, gift_date, notes, photos } = req.body;
      const safePhotos = Array.isArray(photos) ? photos : [];
      const { error } = await supabase.from('gifts').insert({
        gift_name,
        given_by,
        received_by,
        occasion: occasion || null,
        gift_date,
        notes: notes || null,
        photos: safePhotos,
        image_url: safePhotos[0] || null
      });
      if (error) throw error;
      return res.status(200).json({ ok: true });
    }

    if (action === 'edit_gift' && req.method === 'POST') {
      const { id, gift_name, occasion, gift_date, notes, photos } = req.body;
      const safePhotos = Array.isArray(photos) ? photos : [];
      const { error } = await supabase.from('gifts').update({
        gift_name,
        occasion: occasion || null,
        gift_date,
        notes: notes || null,
        photos: safePhotos,
        image_url: safePhotos[0] || null,
        is_edited: true,
        updated_at: new Date().toISOString()
      }).eq('id', id);
      if (error) throw error;
      return res.status(200).json({ ok: true });
    }

    if (action === 'delete_gift' && req.method === 'POST') {
      const { id } = req.body;
      await supabase.from('comments').delete().eq('item_type', 'gift').eq('item_id', id);
      const { error } = await supabase.from('gifts').delete().eq('id', id);
      if (error) throw error;
      return res.status(200).json({ ok: true });
    }

    // 8. Comments
    if (action === 'add_comment' && req.method === 'POST') {
      const { item_type, item_id, author, text } = req.body;
      if (!item_type || !item_id || !author || !text) {
        return res.status(400).json({ error: 'Missing comment fields' });
      }
      const { data, error } = await supabase
        .from('comments')
        .insert({ item_type, item_id, author, text: String(text).trim() })
        .select()
        .single();
      if (error) throw error;
      return res.status(200).json({ ok: true, comment: data });
    }

    // 9. Letters CRUD
    if (action === 'add_letter' && req.method === 'POST') {
      const { error } = await supabase.from('letters').insert(req.body);
      if (error) throw error;
      return res.status(200).json({ ok: true });
    }

    if (action === 'edit_letter' && req.method === 'POST') {
      const { id, title, open_when_tag, content } = req.body;
      const { error } = await supabase.from('letters').update({
        title,
        open_when_tag: open_when_tag || null,
        content,
        is_edited: true,
        updated_at: new Date().toISOString()
      }).eq('id', id);
      if (error) throw error;
      return res.status(200).json({ ok: true });
    }

    if (action === 'delete_letter' && req.method === 'POST') {
      const { id } = req.body;
      const { error } = await supabase.from('letters').delete().eq('id', id);
      if (error) throw error;
      return res.status(200).json({ ok: true });
    }

    // 10. Passcode update
    if (action === 'update_passcode' && req.method === 'POST') {
      const { passcode } = req.body;
      const { error } = await supabase
        .from('app_settings')
        .upsert({ setting_key: 'passcode', setting_value: String(passcode) });
      if (error) throw error;
      return res.status(200).json({ ok: true });
    }

    // 11. FAST GAMES & WEBSITES SYNC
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
      const { game_type, payload, created_by } = req.body;
      const { data, error } = await supabase
        .from('game_entries')
        .insert({ game_type, payload, created_by })
        .select()
        .single();
      if (error) throw error;
      return res.status(200).json({ ok: true, entry: data });
    }

    if (action === 'update_game_entry' && req.method === 'POST') {
      const { id, payload } = req.body;
      const { error } = await supabase.from('game_entries').update({ payload }).eq('id', id);
      if (error) throw error;
      return res.status(200).json({ ok: true });
    }

    if (action === 'save_board' && req.method === 'POST') {
      const { game_key, board, turn, winner } = req.body;
      const { error } = await supabase
        .from('game_boards')
        .upsert({ game_key, board, turn, winner: winner || null, updated_at: new Date().toISOString() });
      if (error) throw error;
      return res.status(200).json({ ok: true });
    }

    if (action === 'bump_score' && req.method === 'POST') {
      const { user, delta } = req.body;
      const { data: row } = await supabase.from('game_scores').select('*').eq('user_name', user).single();
      const today = new Date().toISOString().split('T')[0];
      const nextScore = (row?.score || 0) + (parseInt(delta, 10) || 1);
      const nextStreak = row?.last_played === today ? (row?.streak || 1) : (row?.streak || 0) + 1;
      const { error } = await supabase
        .from('game_scores')
        .upsert({ user_name: user, score: nextScore, streak: nextStreak, last_played: today });
      if (error) throw error;
      return res.status(200).json({ ok: true, score: nextScore, streak: nextStreak });
    }

    // 12. OUR WEBSITES CRUD
    if (action === 'add_website' && req.method === 'POST') {
      const { title, description, url, icon, added_by } = req.body;
      if (!/^https?:\/\//i.test(url || '')) {
        return res.status(400).json({ error: 'URL must start with http:// or https://' });
      }
      const { error } = await supabase.from('websites').insert({
        title,
        description: description || null,
        url,
        icon: icon || '🌐',
        added_by
      });
      if (error) throw error;
      return res.status(200).json({ ok: true });
    }

    if (action === 'delete_website' && req.method === 'POST') {
      const { id } = req.body;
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
