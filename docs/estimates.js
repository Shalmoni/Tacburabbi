// The national Open Bus snapshot reports progress in metres from the origin.
// SIRI journey IDs often differ from GTFS trip IDs. Match by route and exact
// scheduled start, and reject ambiguous assignments in either feed.
const israelClock = new Intl.DateTimeFormat('en-CA', {
  timeZone:'Asia/Jerusalem', year:'numeric', month:'2-digit', day:'2-digit',
  hour:'2-digit', minute:'2-digit', second:'2-digit', hourCycle:'h23'
});
function serviceClock(ms) {
  const parts = Object.fromEntries(israelClock.formatToParts(ms).map(p => [p.type,p.value]));
  return {date:[parts.year,parts.month,parts.day].join('-'),
    time:Number(parts.hour)*3600 + Number(parts.minute)*60 + Number(parts.second)};
}

function observations(snapshot, now) {
  const records = new Map();
  const deliveries = snapshot.Siri.ServiceDelivery.StopMonitoringDelivery;
  for (const delivery of [deliveries].flat()) {
    for (const visit of [delivery.MonitoredStopVisit || []].flat()) {
      const journey = visit.MonitoredVehicleJourney;
      const recorded = Date.parse(visit.RecordedAtTime);
      const start = Date.parse(journey?.OriginAimedDepartureTime);
      const meters = Number(journey?.MonitoredCall?.DistanceFromStop);
      if (!(recorded <= now && now-recorded <= 180000 && start <= recorded && meters > 0)) continue;
      const key = journey.LineRef + '/' + start;
      const vehicle = journey.VehicleRef;
      if (!vehicle) continue;
      const previous = records.get(key);
      if (previous === null || (previous && previous.vehicle !== vehicle)) {
        records.set(key, null);
      } else if (!previous || previous.recorded < recorded) {
        records.set(key, {route:journey.LineRef, start, recorded, meters, vehicle,
          lat:Number(journey.VehicleLocation?.Latitude), lon:Number(journey.VehicleLocation?.Longitude),
          trainNumber:journey.FramedVehicleJourneyRef?.DatedVehicleJourneyRef});
      }
    }
  }
  return records;
}

function tripKey(route, date, seconds) {
  return route + '/' + date + '/' + seconds;
}
function serviceRecords(records, date) {
  const result = new Map();
  for (const record of records.values()) {
    if (!record) continue;
    const origin = serviceClock(record.start);
    const days = (Date.parse(origin.date)-Date.parse(date))/86400000;
    if (days === 0 || days === 1) {
      result.set(tripKey(record.route,date,origin.time+days*86400),record);
    }
  }
  return result;
}

function progressDelay(pattern, times, record) {
  const distances = pattern.d;
  if (!distances || !record) return;
  const next = distances.findIndex(value => value > record.meters);
  if (next < 1) return;
  const before = distances[next-1];
  const fraction = (record.meters-before)/(distances[next]-before);
  const elapsed = (record.recorded-record.start)/1000;
  const scheduled = times[next*2-1] + fraction*(times[next*2]-times[next*2-1]);
  const delay = elapsed - (scheduled-times[1]);
  if (Math.abs(delay) <= 3600) return delay;
}

function forecast(pattern, times, index, record, now) {
  if (!record || record.recorded > now || now-record.recorded > 180000) return;
  const delay = progressDelay(pattern,times,record);
  if (!Number.isFinite(delay) || pattern.d[index] <= record.meters) return;
  // Blend the trip's observed pace with the timetable. Cap the adjustment
  // so a late start or a short first segment cannot dominate the forecast.
  const elapsed = (record.recorded-record.start)/1000;
  const planned = elapsed-delay;
  const remaining = times[2*index]-times[1]-planned;
  const pace = Math.min(1.85, Math.max(0.8, 1 + delay/(planned+600)));
  const eta = record.recorded + remaining*pace*1000;
  if (eta > now && eta-now <= 20*60000) return eta;
}
