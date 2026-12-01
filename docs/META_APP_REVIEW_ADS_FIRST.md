# Meta App Review: first request (ads)

DRAFT. Written from the code, not from a live test. Before pasting a text into Meta, do the steps in its recording. If a step does not work, fix it or cut that claim.

## Blockers: fix before recording

1. **Page list ignores the user's Facebook login.** Users choose which Pages to share on Facebook's login screen, but `meta-oauth-callback` does not save a Page. Desktop Settings has a **Verify** button with a Page and dataset dropdown. `verify-ad-account-connection` now reads them only with the user's Facebook login for accounts connected that way. The change is deployed (version 32) and was tested with a fake Meta, **not yet with a real Facebook login**. Other screens still ask for a pasted Page ID.
2. **Partner sharing text.** The Facebook connect panel also offers "Business ID share". The reviewer should not be sent that way.
3. **App links.** Privacy, terms, data deletion and app domains in App settings must point to Revora. First confirm whether Sofi still uses this app.
4. **Login setup.** Real users need a smaller Facebook Login for Business configuration. Keep `MINE` unchanged for testers, and give testers a way to keep using it.
5. **Test account.** It must be connected with Continue with Facebook, so Revora does not fall back to the shared company token.

Still to decide: whether `pages_manage_ads` stays in the request. It is in the draft, but there is no text for it here yet.

## Texts to paste

### ads_read
Revora is a dashboard for online sellers and media buyers in Nigeria. A user connects their own ad accounts with Facebook Login. Revora uses ads_read to show that user the spend, results and status of their own campaigns, ad sets and ads, next to the orders they record in Revora. The data is shown only to the user's own company in Revora, based on each person's role. We do not sell it. The user can remove the connection at any time.

### ads_management
Revora lets a user create and manage ads in the ad accounts they connect. The user can create a campaign, ad set and ad, turn them on or pause them, and change daily budgets. These actions are started or approved by the user. If the user switches on an automatic rule, such as pausing ads that spend without a sale, Revora follows that rule. Revora also sends purchase events for the user's confirmed orders to the user's own dataset. We only work with ad accounts the user connects.

### business_management
Revora uses business_management to find the business assets the user shares at login, and to work with the user's datasets (pixels): list them, create one when the user asks, and give the user's chosen ad account access to it. This means the user does not have to copy IDs or change these settings by hand. We do not change who owns any asset.

### pages_show_list (use only after blocker 1 is fixed)
After a user connects with Facebook and adds an ad account, Revora uses the user's own login to list the Facebook Pages that the ad account can advertise as. The user chooses which Page their ads run as. The list is shown only to that user's company in Revora.

### pages_read_engagement (use only after blocker 1 is fixed)
Revora reads basic details of the Page the user chooses, such as its name, so the user can confirm the right Page before creating ads.

### Marketing API Access Tier
Revora is used by sellers and media buyers who each connect their own ad accounts. We need standard Marketing API access limits so that reading results and managing ads works reliably as more users connect their accounts.

## Recordings

Use a test company with made-up names and orders. No real customer data, tokens or passwords on screen. Add English captions. Aim for under 2 minutes each.

### Recording A: connect (business_management, pages_show_list, pages_read_engagement)
1. Open Revora signed in as the test user. Caption: "A seller connects their own Meta assets."
2. Go to Settings, then Ad accounts. Click **Continue with Facebook**.
3. Show Meta's screens: choose the test business, ad account, Page and dataset. Show the permissions list.
4. Back in Revora, under **Ad accounts we found**, click **Add** on the test account.
5. On the ad account, click **Verify**, pick the Page from the dropdown and click **Save**. Show the Page name. **(Needs blocker 1 fixed.)**
6. Open the dataset (pixel) screen, choose a dataset and give the ad account access to it.
7. Show the confirmation. Caption: "No IDs were typed or copied."

### Recording B: results (ads_read)
1. Show the login flow, or start straight after Recording A and say so.
2. Open **Campaigns** for the test account.
3. Show spend and results, and change the date range.
4. Show the same campaign and spend in Meta Ads Manager. Use an account that has some past spend, or the numbers will be empty.

### Recording C: manage ads (ads_management)
1. In **Campaigns**, click **New campaign** and complete the steps with test content.
2. Review, then confirm the launch. Control spend: use a test account and pause straight away.
3. Show the new campaign in Meta Ads Manager.
4. In Revora, change its daily budget. Show the change in Ads Manager.
5. Use the switch to pause it. Show it paused in Ads Manager.

### Recording D: disconnect
1. In Settings, click **Remove** on the test ad account and confirm.
2. Caption: "When the last account on a connection is removed, Revora deletes its stored Meta token."

## Reviewer instructions (fill the blanks in Meta's form only, never in this file)

1. Open https://dash.revoracrm.online and sign in with the test login: [email] / [password].
2. Go to Settings, then Ad accounts, and click Continue with Facebook.
3. Use this Meta test access: [how the reviewer gets a test business, ad account and Page, and how to pass any code prompt].
4. Choose the test assets and approve.
5. Click Add on the test ad account, then choose the test Page.
6. Open Campaigns to see results, create a campaign, change its budget and pause it.
7. To disconnect, go to Settings and click Remove on the ad account.

Create a new Revora test user for this. Never give a real password. Confirm the dashboard address above opens before submitting.
