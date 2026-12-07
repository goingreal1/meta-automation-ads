# web-aws: the Revora websites on AWS (replaces Vercel)

Goal: no more "deployment rate limited". Pages and functions run on AWS; a deploy is a GitHub Action with no daily limit.
Customer domains stay on Cloudflare. **Nothing here changes where real domains point.** Until the cutover, Vercel keeps serving visitors.

## What it builds (stack `revora-web`, region af-south-1)
| Piece | What it does |
|---|---|
| S3 bucket `revora-web-<account>-<region>` | `web/` = pages of the main site, `sites/` = the few files the customer-sites address serves, `404.html` at the top |
| CloudFront "main site" | dashboard, Ads Manager, marketing pages, public API (`/v1`, `/api/v1`, `/api/geo`), proxies (`/mcp`, OAuth well-known, `/ads-api/`) |
| CloudFront "customer sites" | `/s/<site>/<page>` and customer domains. Pages from the `revora-web-site` Lambda; `/rv`, `/icons`, `/images` from S3 |
| `revora-web-site` Lambda | `api/site.js`, unchanged, behind an adapter (`lambda/adapter.js`) |
| `revora-web-api` Lambda | `api/v1.js` and `api/geo.js`, unchanged, same adapter |
| 4 CloudFront Functions (`edge/`) | the rules of `vercel.json`: redirects, host home pages, clean URLs, proxy addresses, response headers |

The two distributions stay separate on purpose, like the two Vercel projects: a script pasted on a customer page can never run on the dashboard's address.

## Files
- `edge/*.js` the CloudFront Functions (each must stay under 10,000 bytes; the test checks).
- `test/edge.test.js` checks the edge rules against `vercel.json` (every simple rule in it) plus the tricky cases. `test/lambda.test.js` runs both Lambdas with fake events and a fake Supabase.
- `build.js` builds `web-aws/build/` (Lambda folders, the allow-listed pages, the filled-in template).
- `compare.js` asks live Vercel and the AWS test address the same questions and lists differences (workflow "Compare Vercel and AWS website").
- `template.yaml` the CloudFormation stack. `.github/workflows/deploy-web.yml` deploys it.

```
node web-aws/test/edge.test.js && node web-aws/test/lambda.test.js   # free, no AWS needed
node web-aws/build.js
```

## Turning it on (one time)
1. In AWS, update the `revora-github-oidc` stack (aws/bootstrap/github-oidc.yml) so the deploy role may manage `revora-web`: S3 `revora-web-*` and CloudFront.
2. In GitHub, set the repository variable `WEB_DEPLOY` to `on`, then run "Deploy website to AWS" (or merge any page change).
3. The job summary prints two test addresses (`…cloudfront.net`). Run "Compare Vercel and AWS website" with them and fix what it lists.

## Not built yet (waits for a separate yes)
- Customer domains: `manage-domain` still registers domains on Vercel. It moves to Cloudflare rules that send the typed domain in `x-rv-host` and point at the customer-sites address, plus a script to move the existing domains one at a time.
- Cutover: the certificate (ACM, us-east-1) and the names live in `web-aws/domains.json`; the deploy attaches them to CloudFront. A name only moves when its DNS record at Namecheap points at the CloudFront address. Vercel stays as the fallback for about 2 weeks. `sites.revoracrm.app` and customer domains stay on Vercel.
- Differences from Vercel to know: only the allow-listed files are published (Vercel served the whole repository: SQL, notes, source); `/mcp` still goes to Supabase; every HTML page is sent `no-store` (Vercel did so only for `.html` addresses).
