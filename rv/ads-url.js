// Where the dashboard calls the AWS Lambda "revora-ads". /ads-api/ is a Vercel rewrite (vercel.json) to the Lambda Function URL,
// so the browser only talks to our own site (no cross-site CORS check, works from every Revora domain).
// Used by the dashboard (app/dashboard/js/60-platforms.js) and the Snapchat login return page (oauth/snap.html).
window.REVORA_ADS_URL = "/ads-api/";
