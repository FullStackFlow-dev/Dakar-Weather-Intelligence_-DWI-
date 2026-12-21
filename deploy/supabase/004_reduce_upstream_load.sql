do $migration$
declare definition text;
begin
 definition := pg_get_functiondef('dwi.enqueue_weather_collection()'::regprocedure);
 if position($old$'past_days','7'$old$ in definition)=0 then
  raise exception 'Expected collection configuration not found';
 end if;
 execute replace(definition,$old$'past_days','7'$old$,$new$'past_days','0'$new$);
end $migration$;
