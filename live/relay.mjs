// Only proxy recent national snapshots. No stop IDs, rider coordinates or credentials.
export default {
  async fetch(request) {
    const headers = {'Access-Control-Allow-Origin': '*'};
    if (request.method !== 'GET' || new URL(request.url).pathname !== '/snapshot') {
      return new Response(null, {status: 404, headers});
    }
    const now = Date.now();
    for (let offset = 0; offset < 3; offset++) {
      const stamp = new Date(now - offset * 60000).toISOString();
      const path = stamp.slice(0, 16).replace(/[-T:]/g, '/');
      const url = 'https://open-bus-siri-requester.hasadna.org.il/' + path + '.br';
      const upstream = await fetch(url, {
        cf: {cacheEverything: true, cacheTtlByStatus: {'200-299': 180, '404': 10}}
      });
      if (!upstream.ok) continue;
      return new Response(upstream.body, {
        headers: {...headers, 'Content-Type': 'application/json', 'Content-Encoding': 'br',
          'Cache-Control': 'public, max-age=15'},
        encodeBody: 'manual'
      });
    }
    return new Response(null, {status: 503, headers});
  }
};
