create extension if not exists pg_net with schema extensions;
create extension if not exists pg_cron with schema pg_catalog;

create table dwi.cloud_collection_requests (
 request_id bigint primary key, queued_at timestamptz not null default now(),
 finished_at timestamptz, status text not null default 'pending', error text
);
create function dwi.weather_number(value jsonb, low double precision, high double precision)
returns double precision language plpgsql immutable set search_path = pg_catalog as $$
declare n double precision;
begin
 if value is null or value = 'null'::jsonb then return null; end if;
 if jsonb_typeof(value) <> 'number' then raise exception 'invalid numeric value'; end if;
 n := (value #>> '{}')::double precision;
 if n < low or n > high then raise exception 'numeric value out of range'; end if;
 return n;
end $$;
create function dwi.enqueue_weather_collection() returns void
language plpgsql set search_path = pg_catalog as $$
declare rid bigint;
begin
 if not pg_try_advisory_xact_lock(82731904) then return; end if;
 rid := net.http_get(
  url := 'https://api.open-meteo.com/v1/forecast',
  params := jsonb_build_object(
   'latitude','14.6937,14.671,14.744,14.733,14.769,14.755,14.717',
   'longitude','-17.4441,-17.438,-17.524,-17.483,-17.412,-17.391,-17.267',
   'current','temperature_2m,relative_humidity_2m,apparent_temperature,wind_speed_10m,wind_direction_10m,surface_pressure,weather_code,precipitation',
   'hourly','temperature_2m,relative_humidity_2m,wind_speed_10m,wind_direction_10m,surface_pressure,precipitation',
   'daily','weather_code,temperature_2m_max,temperature_2m_min,precipitation_sum',
   'past_days','7','forecast_days','7','wind_speed_unit','kmh','timezone','Africa/Dakar'),
  timeout_milliseconds := 20000);
 insert into dwi.cloud_collection_requests(request_id) values (rid);
end $$;
create function dwi.complete_weather_collection() returns void
language plpgsql set search_path = pg_catalog as $$
declare
 req record; response record; rows_json jsonb; item jsonb; hourly jsonb; current_data jsonb;
 loc record; pos integer; sid bigint; stamp timestamptz; issued timestamptz; loaded integer;
 seen integer[]; j integer; valid_time timestamptz;
begin
 if not pg_try_advisory_xact_lock(82731905) then return; end if;
 for req in select * from dwi.cloud_collection_requests where status='pending' order by queued_at loop
  select status_code, timed_out, error_msg, content into response
  from net._http_response where id=req.request_id;
  if not found then
   if req.queued_at < now() - interval '2 hours' then
    update dwi.cloud_collection_requests set status='failed', finished_at=now(), error='response_timeout'
    where request_id=req.request_id;
   end if;
   continue;
  end if;
  begin
   if response.status_code is distinct from 200 or response.timed_out or response.error_msg is not null then
    raise exception 'upstream_http_%', coalesce(response.status_code::text,'timeout');
   end if;
   rows_json := response.content::jsonb;
   if jsonb_typeof(rows_json) <> 'array' or jsonb_array_length(rows_json) <> 7 then
    raise exception 'invalid_locations';
   end if;
   stamp := clock_timestamp();
   seen := array[]::integer[];
   for item, j in select value, ordinality::integer from jsonb_array_elements(rows_json) with ordinality loop
    pos := coalesce((item->>'location_id')::integer, j-1);
    if pos < 0 or pos > 6 or pos = any(seen) then raise exception 'invalid_location_id'; end if;
    seen := array_append(seen,pos);
    select * into strict loc from (values
     (0,'dakar','Dakar',14.6937::double precision,-17.4441::double precision),
     (1,'plateau','Plateau',14.671,-17.438),
     (2,'almadies','Almadies',14.744,-17.524),
     (3,'yoff','Yoff',14.733,-17.483),
     (4,'guediawaye','Guédiawaye',14.769,-17.412),
     (5,'pikine','Pikine',14.755,-17.391),
     (6,'rufisque','Rufisque',14.717,-17.267)
    ) as locations(idx,key,name,lat,lon) where idx=pos;
    current_data := item->'current'; hourly := item->'hourly';
    if jsonb_typeof(current_data) is distinct from 'object'
       or jsonb_typeof(hourly->'time') is distinct from 'array'
       or jsonb_typeof(item->'daily') is distinct from 'object' then raise exception 'invalid_payload'; end if;
    issued := (current_data->>'time')::timestamp at time zone 'Africa/Dakar';
    if issued is null or abs(extract(epoch from (stamp-issued))) > 86400 then raise exception 'invalid_issue_time'; end if;
    if exists (select 1 from unnest(array['temperature_2m','relative_humidity_2m','wind_speed_10m',
      'wind_direction_10m','surface_pressure','precipitation']) as f
      where jsonb_typeof(hourly->f) is distinct from 'array'
       or jsonb_array_length(hourly->f) <> jsonb_array_length(hourly->'time')) then
     raise exception 'invalid_hourly_series';
    end if;
    insert into dwi.weather_locations(key,name,latitude,longitude) values(loc.key,loc.name,loc.lat,loc.lon)
     on conflict(key) do nothing;
    insert into dwi.weather_snapshots(location_key,latitude,longitude,collected_at,payload)
     values(loc.key,loc.lat,loc.lon,stamp,item) returning id into sid;
    insert into dwi.weather_measurements(snapshot_id,location_key,kind,collected_at,valid_at,
     temperature_c,humidity_pct,wind_ms,wind_direction_deg,pressure_hpa,precipitation_mm)
    values(sid,loc.key,'current',stamp,issued,
     dwi.weather_number(current_data->'temperature_2m',-100,70),
     dwi.weather_number(current_data->'relative_humidity_2m',0,100),
     dwi.weather_number(current_data->'wind_speed_10m',0,540)/3.6,
     dwi.weather_number(current_data->'wind_direction_10m',0,360),
     dwi.weather_number(current_data->'surface_pressure',100,1200),
     dwi.weather_number(current_data->'precipitation',0,1000));
    loaded := 1;
    for j in 0..jsonb_array_length(hourly->'time')-1 loop
     valid_time := (hourly->'time'->>j)::timestamp at time zone 'Africa/Dakar';
     if valid_time is null or valid_time <= greatest(issued,stamp) then continue; end if;
     insert into dwi.weather_measurements(snapshot_id,location_key,kind,collected_at,valid_at,
      temperature_c,humidity_pct,wind_ms,wind_direction_deg,pressure_hpa,precipitation_mm)
     values(sid,loc.key,'forecast',stamp,valid_time,
      dwi.weather_number(hourly->'temperature_2m'->j,-100,70),
      dwi.weather_number(hourly->'relative_humidity_2m'->j,0,100),
      dwi.weather_number(hourly->'wind_speed_10m'->j,0,540)/3.6,
      dwi.weather_number(hourly->'wind_direction_10m'->j,0,360),
      dwi.weather_number(hourly->'surface_pressure'->j,100,1200),
      dwi.weather_number(hourly->'precipitation'->j,0,1000))
     on conflict(snapshot_id,kind,valid_at) do nothing;
     if found then loaded := loaded + 1; end if;
    end loop;
    insert into dwi.etl_runs(snapshot_id,location_key,started_at,finished_at,status,rows_loaded,rows_rejected)
     values(sid,loc.key,stamp,clock_timestamp(),'success',loaded,0);
   end loop;
   update dwi.cloud_collection_requests set status='success', finished_at=now() where request_id=req.request_id;
  exception when others then
   update dwi.cloud_collection_requests set status='failed', finished_at=now(), error=sqlstate
    where request_id=req.request_id;
   insert into dwi.etl_runs(location_key,started_at,finished_at,status,rows_loaded,rows_rejected,error)
    values('all',req.queued_at,now(),'failed',0,0,'cloud_collection:' || sqlstate);
  end;
 end loop;
end $$;
revoke all on all functions in schema dwi from public, anon, authenticated;
revoke all on all tables in schema dwi from public, anon, authenticated;
