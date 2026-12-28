// Add these handlers inside your api/db.js try { ... } block:

    // ---- FAST GAMES & WEBSITES SYNC ----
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
      const { error } = await supabase
        .from('game_entries')
        .update({ payload })
        .eq('id', id);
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

    // ---- OUR WEBSITES CRUD ----
    if (action === 'add_website' && req.method === 'POST') {
      const { title, description, url, icon, added_by } = req.body;
      if (!/^https?:\/\//i.test(url || '')) {
        return res.status(400).json({ error: 'URL must start with http:// or https://' });
      }
      const { error } = await supabase.from('websites').insert({
        title, description: description || null, url, icon: icon || '🌐', added_by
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
