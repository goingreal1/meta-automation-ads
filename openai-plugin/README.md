# Revora

![Revora logo](./assets/logo.png)

Revora connects your Revora account to ChatGPT so you can run your online selling business by chat. Review how your Facebook, Instagram, TikTok and Snapchat ads are doing, plan and launch campaigns, write ad copy from your own winning ads, manage products and orders, and build sales pages. You sign in with your Revora login, ChatGPT sees and changes only what your login allows, and you can disconnect ChatGPT any time in Revora under Settings, AI apps.

Revora cannot send, request, approve or top up money from ChatGPT. Funding stays in your Revora dashboard.

## What this plugin connects to

This plugin holds no code. It adds one remote MCP server to ChatGPT: `https://revoracrm.app/mcp`, run by Revora. When you connect, ChatGPT opens Revora's sign-in page, and you log in with your Revora account (Revora's sign-in runs on its Supabase project at `oicqtpjjwmgsiluvkmpu.supabase.co`). ChatGPT never sees your password or your Meta login. The server then reaches Meta, TikTok and Snapchat on your behalf, using the ad accounts you linked in Revora.

## What the tools can do

Most tools only read. The tools below change things, and some act outside Revora.

**Spend ad budget**
- launch_plan, launch_tiktok_campaign, launch_snapchat_campaign and launch_on_platforms create campaigns on Meta, TikTok or Snapchat. Unless you ask for a paused draft or a later start, the ads switch on and your ad account starts paying for them. Each launch shows you the plan first and runs only after your clear yes.
- set_budget, set_status, update_object and duplicate_ad change existing ads: raise or lower daily budgets, switch campaigns, ad sets and ads on or off, change targeting, placements and schedules, and copy ads so the copy runs too. These take effect on the ad platform as soon as they run and can raise what you spend.

**Publish and send**
- edit_ad changes the text, button, link or picture of an ad on Meta. Meta may review the ad again.
- publish_sales_page and site_set_live put a sales page or website live, so anyone with the link can open it and order.
- create_lead_form creates an Instant lead form on your Facebook Page.
- social_create_post and social_manage_post post, schedule, approve, edit or delete posts on Revora's own Facebook Page and Instagram. Only Revora staff accounts can use them. A draft post sends the person a WhatsApp message to approve it.

**Delete**
- delete_creative deletes an ad creative that was never used in a campaign.
- remove_site_image deletes a website picture. A live page that shows it will lose the picture.
- site_delete_file deletes a file from a website. It can be brought back with site_rollback.
- discard_image_preview deletes a picture preview that was not saved.
- cancel_plan deletes a draft campaign plan.
- remove_package hides a product package from the order form. It is not erased, so old orders stay correct.
- social_manage_post can delete a Revora social post that has not been posted yet.

**Change access**
- get_edit_link and get_ad_copy_link make a private link, valid for 24 hours with no login, that lets whoever opens it edit your website or a draft campaign plan.
- get_upload_link makes a short-lived link, with no login, where pictures and videos can be uploaded to one of your products.
- link_instagram links the Instagram profile on your Facebook Page to your ad account so Instagram ads can run.

**Pay**
- No tool pays or moves money. get_wallet_balance, get_deposit_account and list_fund_requests only show balances, the account to pay into and funding requests. get_deposit_account creates your Revora pay-in account number if you don't have one yet.
- housing_application_update can mark a housing application fee as paid after the applicant sends a receipt. It records the payment and does not take or send money.

**Other changes inside your Revora account**
- Products and orders: create_product, save_product_facts, set_product_photo, save_package, set_kill_rules.
- Creatives and copy: import_media, import_chat_image, save_image_as_creative, assign_creative, rename_creative, update_creative, add_page_post, add_carousel, update_carousel, save_ad_copy, import_past_ads.
- Campaign drafts: plan_campaign, update_plan, add_ad_set. Drafts spend nothing until a launch.
- Sales pages and websites, saved as drafts until published: start_page_draft, save_page_html, build_sales_page, edit_sales_page, import_html_page, site_new, site_write_file, site_patch_file, site_import_zip, site_rollback, rename_site_image.
- Housing listings: housing_project_save, housing_property_save, and housing_application_update and housing_tour_update, which approve or decline applications and confirm, complete or cancel tours.
- social_import_media stores a picture or video for a Revora social post.

Revora also limits how many launches and changes can come from connected AI apps each day. The Revora dashboard has no such limit.

## Links

- Documentation: https://revoracrm.app/connector.html
- Support: https://revoracrm.app/contact.html or hello@pipinstallsofi.com
- Privacy policy: https://revoracrm.app/privacy.html
- Terms of service: https://revoracrm.app/terms.html
