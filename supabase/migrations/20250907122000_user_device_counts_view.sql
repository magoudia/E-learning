-- Vue d'agrégation des appareils par profil
set search_path = public;

-- Créer ou remplacer la vue qui compte les appareils par profil
create or replace view public.user_device_counts as
select
  ud.profile_id,
  count(*)::int as device_count,
  max(ud.last_seen) as last_seen_most_recent
from public.user_devices ud
group by ud.profile_id;

-- Remarque: RLS s'applique aux tables sous-jacentes. Les politiques sur user_devices déterminent l'accès.
-- Nous ajoutons une politique SELECT supplémentaire pour permettre aux admins de voir tous les appareils.

-- Politique admin (si non existante) pour SELECT sur user_devices
create policy if not exists user_devices_select_admin
on public.user_devices
for select
using (
  public.has_role(auth.uid(), 'admin')
);
