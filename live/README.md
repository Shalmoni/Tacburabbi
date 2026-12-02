The stop board backend uses Python 3.10+ and one threaded Gunicorn worker behind an HTTPS reverse proxy. Run from the repository root with the current docs/network.json. The public endpoint is GET /arrivals?stop=<GTFS stop_id>. The service converts that ID to the public stop code used by SIRI.

Supply SIRI_XML_URL (the complete Ministry-issued HTTPS SIRI-Lite 2.8 XML endpoint before the question mark) and SIRI_KEY through a private service environment file on the approved VM. Adjust SIRI_REQUESTS_PER_MINUTE and SIRI_CACHE_SECONDS to the approved limits. The pilot defaults to 12 upstream requests per minute and a 30-second per-stop cache. Start with:

    gunicorn --chdir live --workers 1 --threads 4 --bind 127.0.0.1:8080 app:application

Verify the VM's outbound IPv4 and a real stop against the Ministry service before enabling the public client. Predictions expire after 90 seconds. Ministry protocol reference: https://www.gov.il/BlobFolder/generalpage/real_time_information_siri/he/ICD_SM_28_31.pdf
