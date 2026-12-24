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

    // 2. Load all data for the logged-in user
    if (action === 'dashboard' && req.method === 'GET') {
      const user = req.query.user || 'Aksh';
      const [moments, letters, gifts, statuses, unreadMiss] = await Promise.all([
        supabase.from('moments').select('*').order('moment_date', { ascending: false }).order('id', { ascending: false }),
        supabase.from('letters').select('*').order('created_at', { ascending: false }),
        supabase.from('gifts').select('*').order('gift_date', { ascending: false }).order('id', { ascending: false }),
        supabase.from('user_status').select('*'),
        supabase.from('miss_you_events').select('*').eq('receiver', user).eq('is_seen', false)
      ]);
      return res.status(200).json({
        moments: moments.data || [],
        letters: letters.data || [],
        gifts: gifts.data || [],
        statuses: statuses.data || [],
        unreadMiss: unreadMiss.data || []
      });
    }

    // 3. Log a "Miss You" spam batch (1 to 299)
    if (action === 'miss' && req.method === 'POST') {
      const { sender, count } = req.body;
      const receiver = sender === 'Aksh' ? 'Pari' : 'Aksh';
      const safeCount = Math.min(299, Math.max(1, parseInt(count, 10) || 1));
      const { error } = await supabase.from('miss_you_events').insert({
        sender,
        receiver,
        tap_count: safeCount
      });
      if (error) throw error;
      return res.status(200).json({ ok: true, saved: safeCount });
    }

    // 4. Mark "Miss You" notifications as seen
    if (action === 'mark_seen' && req.method === 'POST') {
      const { user } = req.body;
      const { error } = await supabase
        .from('miss_you_events')
        .update({ is_seen: true })
        .eq('receiver', user)
        .eq('is_seen', false);
      if (error) throw error;
      return res.status(200).json({ ok: true });
    }

    // 5. Update Mood
    if (action === 'save_mood' && req.method === 'POST') {
      const { user, mood } = req.body;
      const { error } = await supabase
        .from('user_status')
        .upsert({ user_name: user, mood, updated_at: new Date().toISOString() });
      if (error) throw error;
      return res.status(200).json({ ok: true });
    }

    // 6. Add Moment
    if (action === 'add_moment' && req.method === 'POST') {
      const { error } = await supabase.from('moments').insert(req.body);
      if (error) throw error;
      return res.status(200).json({ ok: true });
    }

    // 7. Add Letter
    if (action === 'add_letter' && req.method === 'POST') {
      const { error } = await supabase.from('letters').insert(req.body);
      if (error) throw error;
      return res.status(200).json({ ok: true });
    }

    // 8. Add Gift
    if (action === 'add_gift' && req.method === 'POST') {
      const { error } = await supabase.from('gifts').insert(req.body);
      if (error) throw error;
      return res.status(200).json({ ok: true });
    }

    // 9. Update Passcode
    if (action === 'update_passcode' && req.method === 'POST') {
      const { passcode } = req.body;
      const { error } = await supabase
        .from('app_settings')
        .upsert({ setting_key: 'passcode', setting_value: String(passcode) });
      if (error) throw error;
      return res.status(200).json({ ok: true });
    }

    return res.status(400).json({ error: 'Unknown action' });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ error: err.message || 'Database error' });
  }
}

