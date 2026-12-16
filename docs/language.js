const uiLanguage=localStorage.getItem('tachbu-language') || (navigator.language.startsWith('he')?'he':'en');
const hebrewUI=uiLanguage==='he';
document.documentElement.lang=uiLanguage;
document.documentElement.dir=hebrewUI?'rtl':'ltr';
const languageButton=document.getElementById('language');
languageButton.textContent=hebrewUI?'English':'עברית';
languageButton.lang=hebrewUI?'en':'he';
languageButton.title=hebrewUI?'החלפה לאנגלית':'Switch to Hebrew';
languageButton.onclick=()=>{

  sessionStorage.setItem('tachbu-language-view',JSON.stringify({area:manualArea,tab:currentTab,stop:mapStop?.[0],query:searchText,chosen}));
  localStorage.setItem('tachbu-language',hebrewUI?'en':'he');
  location.reload();
};
const hebrewCopy=Object.fromEntries(`
Israel transit|תחבורה בישראל
Main navigation|ניווט ראשי
Open menu|פתיחת תפריט
Live|זמן אמת
Plan|תכנון
Settings|הגדרות
Language|שפה
Reduce motion|הפחתת תנועה
Live view|סביבי
Plan a ride|תכנון נסיעה
Search|חיפוש
Choose area|בחירת אזור
City, station or stop number|עיר, תחנה או מספר תחנה
Vehicles|כלי רכב
Close map|סגירת מפה
Station or line|תחנה או קו
Station name, stop number or line|שם תחנה, מספר תחנה או קו
Nearby stations|תחנות קרובות
Previous station|תחנה קודמת
Next station|תחנה הבאה
Back to search|חזרה לחיפוש
View nearby|הצגה בסביבה
Map|מפה
Directions|מסלול
Lines|קווים
Saved|שמורים
Timetable info|מידע על הלו״ז
Where to?|לאן נוסעים?
DIRECTIONS|תכנון מסלול
ISRAEL TRANSIT|תחבורה בישראל
Explore|מפה
Your favorites|המועדפים שלי
Stations|תחנות
Loading national timetable…|לוח הזמנים בטעינה…
From|מוצא
To|יעד
Choose a starting point|בחירת נקודת מוצא
Where are you headed?|לאן נוסעים?
Swap origin and destination|החלפה בין מוצא ליעד
When|מתי
Leave at|יציאה בשעה
Arrive by|הגעה עד
Date|תאריך
Time|שעה
Trip preferences|העדפות נסיעה
Walking · transfers · buffer|הליכה · החלפות · מרווח ביטחון
Arrival safety buffer|מרווח ביטחון להגעה
No extra buffer|ללא מרווח נוסף
Maximum transfers|מספר החלפות מרבי
Direct only|ללא החלפות
Walk between stops|הליכה בין תחנות
Same stop only|באותה תחנה בלבד
Buffer applies to “Arrive by.” Transfers include 2 minutes plus estimated walking time. Walking links are approximate; check crossings and access.|מרווח הביטחון חל על תכנון לפי שעת הגעה. לכל החלפה מתווספות שתי דקות וזמן הליכה משוער. מומלץ לבדוק את מעברי החצייה והגישה לתחנות.
Find routes|חיפוש מסלולים
Choose a city for routes serving its central stops, or search for a specific station or address.|אפשר לבחור יישוב לתכנון דרך תחנות מרכזיות בו, או לחפש תחנה או כתובת מסוימת.
Download open-source app|הורדת קוד המקור
Ministry data|נתוני משרד התחבורה
Search the map|חיפוש במפה
Place, stop or line number|מקום, תחנה או מספר קו
Search for an address|חיפוש כתובת
Map selection|בחירה במפה
SCHEDULED DATA|לפי לוח הזמנים
Station map|מפת תחנות
Select a station to see departures or plan a trip.|בחרו תחנה כדי לראות שעות יציאה או לתכנן נסיעה.
Near me|בסביבה שלי
Find my location|איתור המיקום שלי
Estimated walk|הליכה משוערת
A LITTLE TRANSPARENCY|על הנתונים
Your route. Your data.|המסלול והנתונים שלך
Tachbu-Rabbi uses the Ministry of Transport’s national GTFS timetable for stops, lines, trips, and service dates.|נתוני התחנות, הקווים, הנסיעות וימי הפעילות מבוססים על לוח הזמנים הארצי של משרד התחבורה.
Journey plans use scheduled times.|תכנון המסלול מבוסס על לוח הזמנים.
Delays and cancellations may not be reflected. A safety buffer is extra time, not a guarantee.|ייתכנו עיכובים וביטולים. מרווח ביטחון מאפשר להקדים את זמן ההגעה המתוכנן.
Search and journey planning run in your browser. Saved trips stay on this device. The street map uses OpenFreeMap and OpenStreetMap data.|החיפוש ותכנון המסלול מתבצעים בדפדפן. נסיעות שמורות נשמרות במכשיר. מפת הרחובות מבוססת על נתוני מפה פתוחים.
Local place suggestions include|מקור נוסף לשמות מקומות הוא
names and coordinates (|לשמות ולנקודות ציון (ברישיון
). Address lookup uses OpenStreetMap Nominatim when selected. Choose a nearby transit stop to plan the ride. Walking connections use approximate distances.|). חיפוש כתובת נעשה לפי בקשה. לאחר מכן אפשר לבחור תחנה קרובה. מרחקי ההליכה משוערים.
Bus arrival estimates|תחזיות הגעה לאוטובוסים
Green estimates use recent Open Bus vehicle positions and scheduled travel times. Other times follow the timetable.|התחזיות בירוק מבוססות על מיקומי אוטובוסים עדכניים ממיזם אוטובוס פתוח ועל זמני הנסיעה המתוכננים. שאר השעות מוצגות לפי לוח הזמנים.
Close|סגירה
Checking departures…|טעינת זמני יציאה…
Directions here|מסלול לכאן
From here|יציאה מכאן
To here|הגעה לכאן
Scheduled departures · rest of service day|יציאות מתוכננות עד סוף יום השירות
No more scheduled departures today.|אין יציאות מתוכננות נוספות היום.
Nearby stops|תחנות קרובות
Searching addresses…|חיפוש כתובות…
No matching address.|לא נמצאה כתובת מתאימה.
Address search unavailable. Try again.|חיפוש הכתובות אינו זמין כרגע. נסו שוב.
Loading line timetable…|טעינת לוח הזמנים של הקו…
No local matches. Press Search to look up an address.|לא נמצאה התאמה. אפשר ללחוץ על סמל החיפוש כדי לחפש כתובת.
Finding your location…|המיקום שלך באיתור…
Open the HTTPS app link in your phone browser to use location.|כדי לאתר את המיקום יש לפתוח את הקישור המאובטח בדפדפן בטלפון.
Trying an approximate location…|מתבצע ניסיון לאתר מיקום משוער…
Allow Location for this site in your browser settings, then tap Near me again.|יש לאפשר לאתר גישה למיקום בהגדרות הדפדפן ואז ללחוץ שוב על ״בסביבה שלי״.
Location timed out. Tap Near me to retry.|איתור המיקום נמשך זמן רב. נסו שוב בלחיצה על ״בסביבה שלי״.
Check that phone Location Services are on, then tap Near me again.|בדקו ששירותי המיקום פועלים בטלפון ולחצו שוב על ״בסביבה שלי״.
Location found · accurate to about|המיקום נמצא · דיוק משוער של
Your location|המיקום שלך
Choose a nearby transit stop|בחירת תחנת תחבורה קרובה
No indexed transit stops within 1 km.|לא נמצאה תחנה במרחק קילומטר.
No matching stations.|לא נמצאו תחנות מתאימות.
Near the map center|ליד מרכז המפה
All lines|כל הקווים
Saved line|קו שמור
Save line|שמירת קו
Saved station|תחנה שמורה
Save station|שמירת תחנה
Route variant|חלופת מסלול
Search line number, operator or destination|חיפוש מספר קו, מפעיל או יעד
Search lines|חיפוש קווים
No matching lines.|לא נמצאו קווים מתאימים.
Station index unavailable. Reload to retry.|רשימת התחנות לא נטענה. נסו לרענן.
Saved trips|נסיעות שמורות
Save a journey after planning it. It stays on this device.|לאחר תכנון נסיעה אפשר לשמור אותה במכשיר הזה.
Clear saved trips|מחיקת הנסיעות השמורות
Trip saved on this device · Scheduled data|הנסיעה נשמרה במכשיר · לפי לוח הזמנים
Choose a city or stop from the suggestions for each location.|בחרו יישוב או תחנה מרשימת ההצעות לכל נקודה.
Checking the timetable…|בדיקת לוח הזמנים…
Planning across the national schedule…|חיפוש מסלולים בלוח הזמנים הארצי…
Show departures|הצגת יציאות
Scheduled departures|יציאות מתוכננות
No scheduled departures for this stop after the selected time.|אין יציאות מתוכננות מתחנה זו לאחר השעה שנבחרה.
Your journey options|מסלולים אפשריים
No journey found|לא נמצא מסלול
No itinerary found within these settings. Try an earlier departure, more transfers, or a nearby stop. This planner currently searches one service day at a time.|לא נמצא מסלול מתאים. נסו לצאת מוקדם יותר, לאפשר עוד החלפות או לבחור תחנה קרובה. החיפוש מתבצע ביום שירות אחד.
This date is outside the loaded timetable. Refresh the GTFS data or choose another date.|התאריך מחוץ לטווח לוח הזמנים. בחרו תאריך אחר.
Timetable download failed|הורדת לוח הזמנים נכשלה
Timetable is still loading|לוח הזמנים עדיין בטעינה
Journey details|פרטי הנסיעה
Start trip|התחלת נסיעה
Show on map|הצגה במפה
Save trip|שמירת נסיעה
Route connects scheduled stops; street geometry is approximate.|המסלול מחבר בין התחנות המתוכננות. תוואי הדרך משוער.
Trip directions|הנחיות נסיעה
End trip|סיום נסיעה
Trip progress|התקדמות בנסיעה
Stops on this ride|תחנות בנסיעה
At the stop|הגעתי לתחנה
I’ve boarded|עליתי
At my stop|הגעתי לתחנת הירידה
I’m off|ירדתי
Finish trip|סיום הנסיעה
Up next|השלב הבא
Back|חזרה
Scheduled arrival|הגעה מתוכננת
Scheduled times|לפי לוח הזמנים
Scheduled|לפי לוח הזמנים
Walk|הליכה
Transit|תחבורה ציבורית
Light rail|רכבת קלה
Bus|אוטובוס
Train|רכבת
Metro|מטרו
Ferry|מעבורת
Funicular|רכבל קרקעי
Cable car|רכבל
Shared taxi|מונית שירות
On-demand bus|אוטובוס לפי דרישה
City|יישוב
Stop|תחנה
Station|תחנה
Neighborhood|שכונה
Locality|יישוב
Address|כתובת
Line|קו
departure times|שעות יציאה
nearby stops|תחנות קרובות
central stops|תחנות מרכזיות
min scheduled connection|דקות להחלפה
min arrival buffer|דקות מרווח להגעה
min|דק׳
minutes|דקות
transfers|החלפות
transfer|החלפה
stops|תחנות
stop|תחנה
Up to|עד
m straight-line|מ׳ בקו אווירי
m from address|מ׳ מהכתובת
m, estimated|מ׳ בקירוב
m|מ׳
Board|עלייה על
Toward|לכיוון
About|כ־
Get off at|ירידה בתחנת
Arrive at|הגעה אל
Ride|נסיעה של
to|אל
STEP|שלב
OF|מתוך
day|יום
Zoom in|התקרבות
Zoom out|התרחקות
Close popup|סגירת חלונית
Timetable compiled|לוח הזמנים עודכן בתאריך
Service dates|תאריכי השירות
Refresh with the included preparation script.|ניתן לעדכן את הנתונים באמצעות סקריפט ההכנה המצורף.
`.trim().split('\n').map(line=>line.split('|')));
for(const word of ['Stop','City','Locality','Neighborhood','Address'])hebrewCopy[word.toUpperCase()]=hebrewCopy[word];
const escaped=Object.keys(hebrewCopy).sort((a,b)=>b.length-a.length).map(word=>word.replace(/[.*+?^${}()|[\]\\]/g,'\\$&'));
const phrases=new RegExp('(?<![A-Za-z])(?:'+escaped.join('|')+')(?![A-Za-z])','g');
function ui(text){return hebrewUI?String(text).replace(phrases,phrase=>hebrewCopy[phrase]):text}
if(hebrewUI){
  function translateNode(node){
    if(node.nodeType===3){
      if(node.parentElement?.closest('script,style,.leaflet-control-attribution,#language'))return;
      const translated=ui(node.data);
      if(node.data!==translated)node.data=translated;
    } else if(node.nodeType===1){
      if(node.matches('script,style,#language,.leaflet-control-attribution'))return;
      for(const key of ['placeholder','aria-label','title']){
        const value=node.getAttribute(key);
        if(value && ui(value)!==value)node.setAttribute(key,ui(value));
      }
      for(const child of node.childNodes)translateNode(child);
    }
  }
  translateNode(document.body);
  new MutationObserver(records=>{
    for(const mutation of records){
      if(mutation.type==='childList')mutation.addedNodes.forEach(translateNode);
      else translateNode(mutation.target);
    }
  }).observe(document.body,{subtree:true,childList:true,characterData:true,attributes:true,attributeFilter:['aria-label','title','placeholder']});
}
const hebrewLetters=Object.fromEntries(Array.from('אבגדהוזחטיךכלםמןנסעףפץצקרשת').map((c,i)=>[c,['A','B','G','D','H','V','Z','H','T','Y','Kh','K','L','M','M','N','N','S','A','F','P','Ts','Ts','K','R','Sh','T'][i]]));
const namePairs=new Map(Object.entries(feedNames));
function englishName(text){
  if(!text)return '';
  if(namePairs.has(text))return namePairs.get(text);
  if(text.includes('<->'))return text.split('<->').map(englishName).join(' ↔ ');
  const parts=text.split(/([_/#–-])/);
  if(parts.length>1)return parts.map(part=>part==='_'?' · ':part.length>1?englishName(part.trim()):part).join(' ').replace(/\s+/g,' ').trim();
  return text.replace(/[א-ת]+/g,word=>namePairs.get(word)||Array.from(word,(c,i)=>i?hebrewLetters[c].toLowerCase():hebrewLetters[c]).join(''));
}
function nativeName(text){
  const chunks={sh:'ש',ch:'ח',kh:'ח',tz:'צ',ts:'צ',th:'ת',a:'א',b:'ב',c:'ק',d:'ד',e:'י',f:'פ',g:'ג',h:'ה',i:'י',j:'ג׳',k:'ק',l:'ל',m:'מ',n:'נ',o:'ו',p:'פ',q:'ק',r:'ר',s:'ס',t:'ט',u:'ו',v:'ב',w:'ו',x:'קס',y:'י',z:'ז'};
  return text.replace(/[a-z]+/gi,word=>word.toLowerCase().replace(/sh|ch|kh|tz|ts|th|[a-z]/g,key=>chunks[key]));
}
function localeName(text){return hebrewUI?nativeName(text||''):englishName(text||'')}
