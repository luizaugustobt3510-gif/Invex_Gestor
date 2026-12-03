CREATE TABLE public.fitness_diet_meals (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  nome text NOT NULL CHECK (char_length(nome) BETWEEN 1 AND 60),
  horario time NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.fitness_diet_meals TO authenticated;
GRANT ALL ON public.fitness_diet_meals TO service_role;
ALTER TABLE public.fitness_diet_meals ENABLE ROW LEVEL SECURITY;
CREATE POLICY "own diet meals select" ON public.fitness_diet_meals FOR SELECT TO authenticated USING (auth.uid() = user_id);
CREATE POLICY "own diet meals insert" ON public.fitness_diet_meals FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id AND public.fitness_is_premium(auth.uid()));
CREATE POLICY "own diet meals update" ON public.fitness_diet_meals FOR UPDATE TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE POLICY "own diet meals delete" ON public.fitness_diet_meals FOR DELETE TO authenticated USING (auth.uid() = user_id);
CREATE INDEX fitness_diet_meals_user_idx ON public.fitness_diet_meals(user_id, horario);
CREATE TRIGGER fitness_diet_meals_updated BEFORE UPDATE ON public.fitness_diet_meals
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE TABLE public.fitness_diet_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  meal_id uuid NOT NULL REFERENCES public.fitness_diet_meals(id) ON DELETE CASCADE,
  user_id uuid NOT NULL,
  alimento text NOT NULL CHECK (char_length(alimento) BETWEEN 1 AND 80),
  quantidade_g numeric NOT NULL DEFAULT 0 CHECK (quantidade_g > 0 AND quantidade_g <= 5000),
  calorias numeric NOT NULL DEFAULT 0 CHECK (calorias >= 0),
  proteinas numeric NOT NULL DEFAULT 0 CHECK (proteinas >= 0),
  carboidratos numeric NOT NULL DEFAULT 0 CHECK (carboidratos >= 0),
  gorduras numeric NOT NULL DEFAULT 0 CHECK (gorduras >= 0),
  fibras numeric NOT NULL DEFAULT 0 CHECK (fibras >= 0),
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.fitness_diet_items TO authenticated;
GRANT ALL ON public.fitness_diet_items TO service_role;
ALTER TABLE public.fitness_diet_items ENABLE ROW LEVEL SECURITY;
CREATE POLICY "own diet items select" ON public.fitness_diet_items FOR SELECT TO authenticated USING (auth.uid() = user_id);
CREATE POLICY "own diet items insert" ON public.fitness_diet_items FOR INSERT TO authenticated
  WITH CHECK (auth.uid() = user_id AND EXISTS (SELECT 1 FROM public.fitness_diet_meals m WHERE m.id = meal_id AND m.user_id = auth.uid()));
CREATE POLICY "own diet items update" ON public.fitness_diet_items FOR UPDATE TO authenticated USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id AND EXISTS (SELECT 1 FROM public.fitness_diet_meals m WHERE m.id = meal_id AND m.user_id = auth.uid()));
CREATE POLICY "own diet items delete" ON public.fitness_diet_items FOR DELETE TO authenticated USING (auth.uid() = user_id);
CREATE INDEX fitness_diet_items_meal_idx ON public.fitness_diet_items(meal_id);

ALTER TABLE public.fitness_meal_logs
  ADD COLUMN diet_meal_id uuid REFERENCES public.fitness_diet_meals(id) ON DELETE SET NULL;
CREATE INDEX fitness_meal_logs_diet_idx ON public.fitness_meal_logs(user_id, log_date, diet_meal_id);