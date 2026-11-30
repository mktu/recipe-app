-- マイレシピのプリセット画像（image_key）の名残を消す（#298）
--
-- #292 でアプリは image_key を読み書きしなくなり、本番に出た。だから列と引数を消せる
-- （同じ PR で消さなかった理由は docs/OPERATIONS.md「migration とアプリのデプロイは並行で、順番が決まっていない」）。
--
-- note_image_url() も消し、RPC は generated_image_url を recipes.image_url にそのまま写す。
-- 写真（#223）で優先順が要るようになったら、そのときに組み立ての関数を作る

-- ===========================================
-- 1. create_recipe_note
-- ===========================================
-- 引数を減らすと CREATE OR REPLACE では別のオーバーロードになり、旧シグネチャが残る
DROP FUNCTION create_recipe_note(UUID, TEXT, JSONB, JSONB, UUID[], JSONB, TEXT, TEXT, TEXT, INTEGER);

CREATE FUNCTION create_recipe_note(
  p_user_id UUID,
  p_title TEXT,
  p_ingredients JSONB,
  p_steps JSONB,
  p_ingredient_ids UUID[],
  p_unmatched JSONB,
  p_servings TEXT DEFAULT NULL,
  p_memo TEXT DEFAULT NULL,
  p_cooking_time_minutes INTEGER DEFAULT NULL
)
RETURNS TABLE (note_id UUID, recipe_id UUID)
LANGUAGE plpgsql
AS $$
DECLARE
  v_note_id UUID := gen_random_uuid();
  v_recipe_id UUID;
BEGIN
  INSERT INTO recipes (
    user_id, title, url, source_name,
    ingredients_raw, memo, cooking_time_minutes, ingredients_linked
  ) VALUES (
    p_user_id,
    p_title,
    '/notes/' || v_note_id,
    'マイレシピ',
    COALESCE(p_ingredients, '[]'::jsonb),
    p_memo,
    p_cooking_time_minutes,
    COALESCE(array_length(p_ingredient_ids, 1), 0) > 0
  )
  RETURNING id INTO v_recipe_id;

  INSERT INTO recipe_ingredients (recipe_id, ingredient_id, is_main)
  SELECT DISTINCT v_recipe_id, ing.id, TRUE
  FROM unnest(COALESCE(p_ingredient_ids, ARRAY[]::UUID[])) AS ing(id);

  INSERT INTO unmatched_ingredients (raw_name, normalized_name, recipe_id)
  SELECT u.raw_name, u.normalized_name, v_recipe_id
  FROM jsonb_to_recordset(COALESCE(p_unmatched, '[]'::jsonb))
    AS u(raw_name TEXT, normalized_name TEXT);

  INSERT INTO recipe_notes (
    id, user_id, recipe_id, title, ingredients, steps, servings, image_status
  ) VALUES (
    v_note_id,
    p_user_id,
    v_recipe_id,
    p_title,
    COALESCE(p_ingredients, '[]'::jsonb),
    COALESCE(p_steps, '[]'::jsonb),
    p_servings,
    'pending'
  );

  RETURN QUERY SELECT v_note_id, v_recipe_id;
END;
$$;

REVOKE EXECUTE ON FUNCTION create_recipe_note(UUID, TEXT, JSONB, JSONB, UUID[], JSONB, TEXT, TEXT, INTEGER) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION create_recipe_note(UUID, TEXT, JSONB, JSONB, UUID[], JSONB, TEXT, TEXT, INTEGER) TO service_role;

COMMENT ON FUNCTION create_recipe_note(UUID, TEXT, JSONB, JSONB, UUID[], JSONB, TEXT, TEXT, INTEGER) IS 'ノート行とレシピ行を対で作る。単一トランザクション。image_status を pending にして AI 画像の生成対象にする';

-- ===========================================
-- 2. update_recipe_note
-- ===========================================
DROP FUNCTION update_recipe_note(UUID, UUID, TEXT, JSONB, JSONB, UUID[], JSONB, TEXT, TEXT, TEXT, INTEGER);

CREATE FUNCTION update_recipe_note(
  p_note_id UUID,
  p_user_id UUID,
  p_title TEXT,
  p_ingredients JSONB,
  p_steps JSONB,
  p_ingredient_ids UUID[],
  p_unmatched JSONB,
  p_servings TEXT DEFAULT NULL,
  p_memo TEXT DEFAULT NULL,
  p_cooking_time_minutes INTEGER DEFAULT NULL
)
RETURNS VOID
LANGUAGE plpgsql
AS $$
DECLARE
  v_recipe_id UUID;
  v_generated_image_url TEXT;
BEGIN
  -- FOR UPDATE: 生成の完了（complete_note_image_generation）と重なったとき、ロックなしで読むと
  -- 完了前の NULL を読み、完了が書いた recipes.image_url を NULL で上書きしてしまう
  SELECT n.recipe_id, n.generated_image_url INTO v_recipe_id, v_generated_image_url
  FROM recipe_notes n
  WHERE n.id = p_note_id AND n.user_id = p_user_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'recipe note not found or not owned by user: %', p_note_id
      USING ERRCODE = 'no_data_found';
  END IF;

  UPDATE recipe_notes SET
    title = p_title,
    ingredients = COALESCE(p_ingredients, '[]'::jsonb),
    steps = COALESCE(p_steps, '[]'::jsonb),
    servings = p_servings
  WHERE id = p_note_id;

  IF v_recipe_id IS NULL THEN
    RETURN;
  END IF;

  -- SET 句の右辺の title は更新前の値を指す
  UPDATE recipes SET
    title = p_title,
    image_url = v_generated_image_url,
    ingredients_raw = COALESCE(p_ingredients, '[]'::jsonb),
    memo = p_memo,
    cooking_time_minutes = p_cooking_time_minutes,
    ingredients_linked = COALESCE(array_length(p_ingredient_ids, 1), 0) > 0,
    title_embedding = CASE WHEN title IS DISTINCT FROM p_title THEN NULL ELSE title_embedding END,
    embedding_generated_at = CASE WHEN title IS DISTINCT FROM p_title THEN NULL ELSE embedding_generated_at END,
    embedding_retry_count = CASE WHEN title IS DISTINCT FROM p_title THEN 0 ELSE embedding_retry_count END
  WHERE id = v_recipe_id;

  DELETE FROM recipe_ingredients WHERE recipe_id = v_recipe_id;

  INSERT INTO recipe_ingredients (recipe_id, ingredient_id, is_main)
  SELECT DISTINCT v_recipe_id, ing.id, TRUE
  FROM unnest(COALESCE(p_ingredient_ids, ARRAY[]::UUID[])) AS ing(id);

  DELETE FROM unmatched_ingredients WHERE recipe_id = v_recipe_id;

  INSERT INTO unmatched_ingredients (raw_name, normalized_name, recipe_id)
  SELECT u.raw_name, u.normalized_name, v_recipe_id
  FROM jsonb_to_recordset(COALESCE(p_unmatched, '[]'::jsonb))
    AS u(raw_name TEXT, normalized_name TEXT);
END;
$$;

REVOKE EXECUTE ON FUNCTION update_recipe_note(UUID, UUID, TEXT, JSONB, JSONB, UUID[], JSONB, TEXT, TEXT, INTEGER) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION update_recipe_note(UUID, UUID, TEXT, JSONB, JSONB, UUID[], JSONB, TEXT, TEXT, INTEGER) TO service_role;

COMMENT ON FUNCTION update_recipe_note(UUID, UUID, TEXT, JSONB, JSONB, UUID[], JSONB, TEXT, TEXT, INTEGER) IS 'ノートを更新し、図鑑のレシピ行へ書き戻して食材を貼り直す。image_url は AI 画像の URL を写し直す。タイトル変更時は title_embedding を NULL に落とす（画像は作り直さない）';

-- ===========================================
-- 3. complete_note_image_generation（シグネチャは変えない）
-- ===========================================
CREATE OR REPLACE FUNCTION complete_note_image_generation(p_note_id UUID, p_image_url TEXT)
RETURNS TEXT
LANGUAGE plpgsql
AS $$
DECLARE
  v_previous TEXT;
  v_recipe_id UUID;
BEGIN
  SELECT n.generated_image_url, n.recipe_id INTO v_previous, v_recipe_id
  FROM recipe_notes n
  WHERE n.id = p_note_id AND n.image_status = 'generating'
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'recipe note is not generating an image: %', p_note_id
      USING ERRCODE = 'no_data_found';
  END IF;

  UPDATE recipe_notes SET
    generated_image_url = p_image_url,
    image_status = 'ready',
    image_generation_started_at = NULL
  WHERE id = p_note_id;

  IF v_recipe_id IS NOT NULL THEN
    UPDATE recipes SET image_url = p_image_url WHERE id = v_recipe_id;
  END IF;

  RETURN v_previous;
END;
$$;

COMMENT ON FUNCTION complete_note_image_generation(UUID, TEXT) IS 'AI 画像の URL を保存して ready にし、recipes.image_url に写す。差し替え前の URL を返す';

-- ===========================================
-- 4. 組み立ての関数と列
-- ===========================================
DROP FUNCTION note_image_url(TEXT, TEXT);
DROP FUNCTION note_placeholder_image_url(TEXT);

-- CHECK 制約（recipe_notes_image_key_format）も列と一緒に消える
ALTER TABLE recipe_notes DROP COLUMN image_key;
