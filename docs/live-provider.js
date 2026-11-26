/** Future live adapter. Keep Ministry credentials on your approved server.
 * endpoint/arrivals?stop=<GTFS stop_id> should return:
 * {arrivals:[{tripId,routeId,stopId,expectedArrival,recordedAt}], fetchedAt}
 * Times are ISO 8601 timestamps with offsets. Match IDs to the current GTFS.
 * Do not mark stale or unmatched predictions as live.
 */
export class LiveProvider {
 constructor(endpoint=null){this.endpoint=endpoint}
 async arrivals(stopId){
  if(!this.endpoint)return {available:false,arrivals:[],reason:'not_configured'};
  const url=new URL('arrivals',this.endpoint.endsWith('/')?this.endpoint:this.endpoint+'/');url.searchParams.set('stop',stopId);
  try{let response=await fetch(url,{signal:AbortSignal.timeout(8000)});if(!response.ok)throw Error('Live service unavailable');let data=await response.json();let now=Date.now();return {available:true,arrivals:(data.arrivals||[]).filter(a=>Number.isFinite(Date.parse(a.recordedAt))&&now-Date.parse(a.recordedAt)<90000&&now>=Date.parse(a.recordedAt)&&Number.isFinite(Date.parse(a.expectedArrival)))};}catch{return {available:false,arrivals:[],reason:'unavailable'}}
 }
}
