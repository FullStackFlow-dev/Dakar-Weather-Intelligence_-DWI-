select cron.schedule('dwi-weather-extract','*/30 * * * *','select dwi.enqueue_weather_collection()');
select cron.schedule('dwi-weather-process','2,32 * * * *','select dwi.complete_weather_collection()');
