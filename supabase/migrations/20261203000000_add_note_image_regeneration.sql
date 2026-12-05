-- マイレシピの AI 画像を、人が明示的に作り直す・外す（#293）
--
-- 作り直しは pending に戻すだけで、生成と差し替えは #287 の仕組み（claim → complete）に乗る。
-- complete は image_status = 'generating' の行しか完了させないので、
-- 外す（none に戻す）・作り直しを受け付け直す（pending に戻す）と、走っている生成の完了は失敗し、上げたファイルは消される

-- ===========================================
-- 1. 今月の生成数
-- ===========================================
-- 月の区切りは claim_note_image_generations と同じ（JST の暦月）。変えるときは両方を揃える
CREATE FUNCTION count_monthly_note_image_generations(p_user_id UUID)
RETURNS INTEGER
LANGUAGE sql
STABLE
AS $$
  SELECT count(*)::INTEGER
  FROM image_generations g
  WHERE g.user_id = p_user_id
    AND g.created_at >= date_trunc('month', now() AT TIME ZONE 'Asia/Tokyo') AT TIME ZONE 'Asia/Tokyo';
$$;

REVOKE EXECUTE ON FUNCTION count_monthly_note_image_generations(UUID) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION count_monthly_note_image_generations(UUID) TO service_role;

COMMENT ON FUNCTION count_monthly_note_image_generations(UUID) IS '今月（JST）の AI 画像の生成数。ボタンの表示用で、上限の最終的な判定は claim_note_image_generations が行う';

-- ===========================================
-- 2. 作り直しの受付
-- ===========================================
-- 戻り値: requested（pending にした）/ busy（生成中）/ limit（今月の上限に達している）
-- 生成中の押し直しを受け付けると、走っている側の完了が失敗して 1 回分が無駄になるので断る。
-- ただし 10 分（claim が拾い直す基準と同じ）以上止まっていれば受け付ける（cron が動いていない環境で押せなくならないように）
CREATE FUNCTION request_note_image_regeneration(
  p_note_id UUID,
  p_user_id UUID,
  p_monthly_limit INTEGER DEFAULT 30,
  p_max_attempts INTEGER DEFAULT 3
)
RETURNS TEXT
LANGUAGE plpgsql
AS $$
DECLARE
  v_status TEXT;
  v_started_at TIMESTAMPTZ;
BEGIN
  SELECT n.image_status, n.image_generation_started_at INTO v_status, v_started_at
  FROM recipe_notes n
  WHERE n.id = p_note_id AND n.user_id = p_user_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'recipe note not found or not owned by user: %', p_note_id
      USING ERRCODE = 'no_data_found';
  END IF;

  IF v_status = 'generating' AND v_started_at >= now() - interval '10 minutes' THEN
    RETURN 'busy';
  END IF;

  IF count_monthly_note_image_generations(p_user_id) >= p_monthly_limit THEN
    RETURN 'limit';
  END IF;

  -- 押したときは 1 回だけ試す（残りを 1 回にする）。押した人は結果を待っているので、失敗はすぐ failed にして伝え、
  -- やり直すかは人が決める。cron の拾い直しを待つと失敗が数分伝わらず、1 回押しただけで月の枠を最大 3 使う。
  -- 試行回数を「上限 − 1」にして、生成側（claim の `< p_max_attempts`・releaseClaim の `>= NOTE_IMAGE_MAX_ATTEMPTS`）に
  -- 最後の 1 回だと思わせている。p_max_attempts が生成側の上限とずれると、試す回数が変わる
  UPDATE recipe_notes SET
    image_status = 'pending',
    image_retry_count = p_max_attempts - 1,
    image_generation_started_at = NULL
  WHERE id = p_note_id;

  RETURN 'requested';
END;
$$;

REVOKE EXECUTE ON FUNCTION request_note_image_regeneration(UUID, UUID, INTEGER, INTEGER) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION request_note_image_regeneration(UUID, UUID, INTEGER, INTEGER) TO service_role;

COMMENT ON FUNCTION request_note_image_regeneration(UUID, UUID, INTEGER, INTEGER) IS 'AI 画像の作り直しを受け付けて pending にする。試すのは 1 回だけ。差し替えは生成が成功したときだけ（失敗したら前の画像のまま）';

-- ===========================================
-- 3. 外す
-- ===========================================
-- 外した URL を返す（呼び出し側が Storage から消す）
CREATE FUNCTION remove_note_generated_image(p_note_id UUID, p_user_id UUID)
RETURNS TEXT
LANGUAGE plpgsql
AS $$
DECLARE
  v_previous TEXT;
  v_recipe_id UUID;
BEGIN
  SELECT n.generated_image_url, n.recipe_id INTO v_previous, v_recipe_id
  FROM recipe_notes n
  WHERE n.id = p_note_id AND n.user_id = p_user_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'recipe note not found or not owned by user: %', p_note_id
      USING ERRCODE = 'no_data_found';
  END IF;

  UPDATE recipe_notes SET
    generated_image_url = NULL,
    image_status = 'none',
    image_retry_count = 0,
    image_generation_started_at = NULL
  WHERE id = p_note_id;

  IF v_recipe_id IS NOT NULL THEN
    UPDATE recipes SET image_url = NULL WHERE id = v_recipe_id;
  END IF;

  RETURN v_previous;
END;
$$;

REVOKE EXECUTE ON FUNCTION remove_note_generated_image(UUID, UUID) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION remove_note_generated_image(UUID, UUID) TO service_role;

COMMENT ON FUNCTION remove_note_generated_image(UUID, UUID) IS 'AI 画像を外して表紙に戻す（none にする）。外した URL を返す';
