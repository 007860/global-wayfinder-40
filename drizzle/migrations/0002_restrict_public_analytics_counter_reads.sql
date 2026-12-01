DROP POLICY IF EXISTS "anyone can read counters" ON public.analytics_counters;
CREATE POLICY "public can read displayed counters"
ON public.analytics_counters
FOR SELECT
TO anon, authenticated
USING (name IN ('total_traffic', 'consultations_booked'));