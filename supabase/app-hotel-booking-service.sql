-- Allow Hotel Booking requests from the app (website parity).
alter table public.customer_requests drop constraint if exists customer_requests_service_type_check;
alter table public.customer_requests add constraint customer_requests_service_type_check
  check (service_type in ('umrah','visit_visa','air_ticket','gamca','jobs_abroad','study_germany','tour','hotel_booking','other'));
