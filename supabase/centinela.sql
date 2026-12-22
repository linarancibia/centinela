-- CENTINELA: estructura de la base de datos (Supabase)

-- 1. Perfiles
create table public.perfiles (
  id uuid primary key references auth.users on delete cascade,
  organismo text not null,
  rol text not null default 'reportante' check (rol in ('reportante','analista'))
);

create function public.crear_perfil() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.perfiles (id, organismo)
  values (new.id, coalesce(nullif(trim(new.raw_user_meta_data->>'organismo'), ''), 'Sin organismo'));
  return new;
end $$;

create trigger al_crear_usuario after insert on auth.users
for each row execute function public.crear_perfil();

create function public.es_analista() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.perfiles where id = auth.uid() and rol = 'analista')
$$;

-- 2. Reportes
create table public.reportes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users,
  organismo text,
  tipo text not null check (tipo in ('phishing','ransomware','acceso_no_autorizado','filtracion','caida_servicio','otro')),
  sistema_afectado text,
  descripcion text not null,
  datos_personales boolean not null default false,
  servicio_caido boolean not null default false,
  indicador text,
  evidencia_path text,
  evidencia_hash text,
  prioridad text,
  estado text not null default 'nuevo' check (estado in ('nuevo','en_analisis','cerrado')),
  created_at timestamptz not null default now()
);

-- La base asigna organismo y prioridad
create function public.preparar_reporte() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  new.organismo := (select organismo from public.perfiles where id = auth.uid());
  new.indicador := nullif(lower(trim(new.indicador)), '');
  new.estado := 'nuevo';
  new.created_at := now();
  new.prioridad := case
    when new.tipo = 'ransomware' or (new.servicio_caido and new.datos_personales) then 'critica'
    when new.servicio_caido or new.datos_personales then 'alta'
    when new.tipo in ('phishing','acceso_no_autorizado') then 'media'
    else 'baja'
  end;
  return new;
end $$;

create trigger antes_de_insertar before insert on public.reportes
for each row execute function public.preparar_reporte();

-- 3. Campañas: mismo indicador en 2 o más organismos
create view public.campanas with (security_invoker = true) as
select indicador,
       count(*) as reportes,
       count(distinct organismo) as organismos,
       max(created_at) as ultimo
from public.reportes
where indicador is not null
group by indicador
having count(distinct organismo) > 1;

-- 4. Permisos
alter table public.perfiles enable row level security;
alter table public.reportes enable row level security;

grant select on public.perfiles, public.reportes, public.campanas to authenticated;
grant insert on public.reportes to authenticated;
grant update (estado) on public.reportes to authenticated;

create policy "ver perfil" on public.perfiles for select to authenticated
  using (id = auth.uid() or public.es_analista());

create policy "ver reportes" on public.reportes for select to authenticated
  using (user_id = auth.uid() or public.es_analista());

create policy "crear reporte" on public.reportes for insert to authenticated
  with check (user_id = auth.uid());

create policy "analista actualiza" on public.reportes for update to authenticated
  using (public.es_analista()) with check (public.es_analista());

-- 5. Evidencias
insert into storage.buckets (id, name, public) values ('evidencias', 'evidencias', false);

create policy "subir evidencia" on storage.objects for insert to authenticated
  with check (bucket_id = 'evidencias' and (storage.foldername(name))[1] = auth.uid()::text);

create policy "ver evidencia" on storage.objects for select to authenticated
  using (bucket_id = 'evidencias' and ((storage.foldername(name))[1] = auth.uid()::text or public.es_analista()));

-- 6. Tiempo real
alter publication