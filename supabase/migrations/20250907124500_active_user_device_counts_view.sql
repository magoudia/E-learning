-- Vue d'appareils actifs sur une fenêtre glissante de 5 minutes
set search_path = public;

create or replace view public.active_user_device_counts as
select
  ud.profile_id,
  count(*)::int as active_device_count,
  max(ud.last_seen) as last_seen_most_recent
from public.user_devices ud
where ud.last_seen > now() - interval '5 minutes'
group by ud.profile_id;

-- RLS: la vue s'appuie sur user_devices, dont l'accès est contrôlé par ses politiques.
-- Les admins ont déjà une politique SELECT explicite (user_devices_select_admin) ajoutée précédemment.
