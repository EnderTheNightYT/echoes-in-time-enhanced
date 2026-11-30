DROP POLICY IF EXISTS "Matches are public" ON public.mp_matches;
DROP POLICY IF EXISTS "Multiplayer profiles are public" ON public.mp_profiles;
CREATE POLICY "Own multiplayer profile" ON public.mp_profiles FOR SELECT TO authenticated USING (auth.uid() = user_id);
DROP POLICY IF EXISTS "Results are public" ON public.mp_results;
CREATE POLICY "Own multiplayer results" ON public.mp_results FOR SELECT TO authenticated USING (auth.uid() = user_id);
REVOKE SELECT ON public.mp_matches FROM anon;
REVOKE SELECT ON public.mp_profiles FROM anon;
REVOKE SELECT ON public.mp_results FROM anon;

REVOKE SELECT ON public.profiles FROM anon, authenticated;
GRANT SELECT (id, display_name, avatar_url, title, discord_hidden, updated_at) ON public.profiles TO anon, authenticated;

CREATE OR REPLACE FUNCTION public.public_discords(_ids uuid[])
RETURNS TABLE(id uuid, discord text) LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT p.id, CASE WHEN p.discord_hidden THEN '' ELSE p.discord END FROM public.profiles p WHERE p.id = ANY(_ids[1:300])
$$;
CREATE OR REPLACE FUNCTION public.my_discord()
RETURNS TABLE(discord text, discord_hidden boolean) LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT p.discord, p.discord_hidden FROM public.profiles p WHERE p.id = auth.uid()
$$;
REVOKE ALL ON FUNCTION public.public_discords(uuid[]) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.my_discord() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.public_discords(uuid[]) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.my_discord() TO authenticated;