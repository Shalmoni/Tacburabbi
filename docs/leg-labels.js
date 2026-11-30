// Route types used by the Israeli Ministry of Transport's timetable.
function rideLabel(leg) {
  const type = leg.routeType ?? lineById.get(leg.route)?.[4];
  const mode = {
    0: 'Light rail', 1: 'Metro', 2: 'Train', 3: 'Bus', 4: 'Ferry',
    5: 'Funicular', 6: 'Cable car', 7: 'Funicular', 8: 'Shared taxi',
    715: 'On-demand bus'
  }[type] || 'Transit';
  const number=leg.line && (typeof hebrewUI!=='undefined' && !hebrewUI ? String(leg.line).replace(/[אבגדהו]$/g,c=>'ABCDEF'['אבגדהו'.indexOf(c)]) : leg.line);
  return [mode, number].filter(Boolean).join(' ');
}

function walkLabel(leg) {
  // Use the same estimate as the router, including its walking-distance allowance.
  const seconds = Math.max(0, leg.arrive - leg.depart);
  return seconds < 60 ? 'Walk <1 min' : 'Walk ~' + Math.round(seconds / 60) + ' min';
}
