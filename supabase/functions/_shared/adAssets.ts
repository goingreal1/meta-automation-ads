// Which Facebook Pages and datasets one ad account may use, so a campaign can pick them.
//
// A person who used "Continue with Facebook" is read with their own login, so Meta only returns their own things.
// Accounts shared with Revora's Business as a partner are ALL read with Revora's one shared token, and Meta's Page
// list for them can include other customers' Pages. Those are filtered here: a company only gets Pages it already
// uses, or Pages owned by its own Business. A Page linked to another company is never offered.
// deno-lint-ignore-file no-explicit-any
const GRAPH = "https://graph.facebook.com/v21.0";
const REVORA_BUSINESS_ID = Deno.env.get("META_BUSINESS_ID") ?? "";
const digits = (v: unknown) => String(v ?? "").replace(/\D/g, "");

async function graph(path: string, token: string) {
  const url = `${GRAPH}/${path}${path.includes("?") ? "&" : "?"}access_token=${encodeURIComponent(token)}`;
  return await fetch(url).then((r) => r.json()).catch((e) => ({ error: { message: String(e?.message ?? e) } }));
}

// Every item of a Meta list, following its pages. Returns Meta's error instead of a half list.
export async function metaList(path: string, token: string): Promise<{ data: { id: string; name: string }[]; error?: any }> {
  const out: { id: string; name: string }[] = [];
  let page = await graph(`${path}?fields=id,name&limit=100`, token);
  for (let n = 0; n < 10; n++) {
    if (page?.error) return { data: [], error: page.error };
    for (const x of page?.data ?? []) out.push({ id: String(x.id), name: x.name });
    if (!page?.paging?.next) break;
    page = await fetch(page.paging.next).then((r) => r.json()).catch((e) => ({ error: { message: String(e?.message ?? e) } }));
  }
  return { data: out };
}

// Narrows Meta's Page list to the ones this company may see. `ownLogin` is true only when the list was read with
// the person's own Facebook login, never with Revora's shared token.
export async function companyPages<T extends { id: string }>(db: any, account: any, pages: T[], token: string, ownLogin: boolean): Promise<T[]> {
  if (ownLogin) return pages;
  const [{ data: linked, error: linkedError }, { data: partners, error: partnerError }] = await Promise.all([
    db.from("ad_accounts").select("company_id, fb_page_id").not("fb_page_id", "is", null),
    db.from("media_buyer_bms").select("business_id").eq("company_id", account.company_id),
  ]);
  if (linkedError || partnerError) throw new Error("Could not check which Pages belong to your company. Try again.");
  const mine = new Set<string>(), others = new Set<string>();
  for (const row of linked ?? []) (row.company_id === account.company_id ? mine : others).add(digits(row.fb_page_id));
  const businesses = new Set<string>((partners ?? []).map((p: any) => digits(p.business_id)));
  const owner = await graph(`act_${digits(account.meta_ad_account_id)}?fields=business{id}`, token);
  if (owner?.business?.id) businesses.add(String(owner.business.id));
  // Revora's own Business is not a customer's: only Pages a company already uses come through from it.
  businesses.delete(REVORA_BUSINESS_ID);
  businesses.delete("");
  const keep = await Promise.all(pages.map(async (page) => {
    if (mine.has(page.id)) return true;
    if (others.has(page.id) || !businesses.size) return false;
    const info = await graph(`${page.id}?fields=business{id}`, token);
    return !!info?.business?.id && businesses.has(String(info.business.id));
  }));
  return pages.filter((_, i) => keep[i]);
}

const ACCOUNT_FIELDS = "id, company_id, meta_ad_account_id, fb_page_id, meta_pixel_id";
async function loadAccount(db: any, accountId: string) {
  const { data } = await db.from("ad_accounts").select(ACCOUNT_FIELDS).eq("id", accountId).maybeSingle();
  if (!data) throw new Error("That ad account was not found.");
  return data;
}

// The Page a request may use on this ad account: the saved one when nothing else is asked for, otherwise the asked
// one only if it is in this company's list. The caller must already know the person may use this ad account.
export async function checkPage(db: any, accountId: string, wanted: unknown, token: string, ownLogin: boolean): Promise<string> {
  const account = await loadAccount(db, accountId);
  const asked = digits(wanted), saved = digits(account.fb_page_id);
  if (!asked || asked === saved) return saved;
  const list = await metaList(`act_${digits(account.meta_ad_account_id)}/promote_pages`, token);
  if (list.error) throw new Error(`Meta did not return this ad account's Pages: ${list.error.message}`);
  const allowed = await companyPages(db, account, list.data.filter((p) => p.id === asked), token, ownLogin);
  if (!allowed.length) throw new Error("This ad account cannot use the Facebook Page you chose. Choose another Page, or link it in Settings, Pages and datasets.");
  return asked;
}

// The same for datasets. Meta's dataset list is already limited to the ad account.
export async function checkDataset(db: any, accountId: string, wanted: unknown, token: string): Promise<string> {
  const account = await loadAccount(db, accountId);
  const asked = digits(wanted), saved = digits(account.meta_pixel_id);
  if (!asked || asked === saved) return saved;
  const list = await metaList(`act_${digits(account.meta_ad_account_id)}/adspixels`, token);
  if (list.error) throw new Error(`Meta did not return this ad account's datasets: ${list.error.message}`);
  if (!list.data.some((p) => p.id === asked)) throw new Error("This ad account cannot use the dataset you chose. Choose another dataset.");
  return asked;
}

async function idSet(path: string, token: string): Promise<Set<string>> {
  const r = await metaList(path, token);
  return new Set(r.data.map((x) => x.id));
}
// When a Page is in Revora's Business (shared by the customer) but Revora's system user is not assigned to it, Meta refuses to create ads
// ("Missing Page permission"). Assign the system user here so nobody has to do it by hand. Returns true if the assignment was made now.
// Meta only grants tasks the customer shared, so try the full set first, then the minimum needed to advertise.
export async function ensureBotAssigned(pageId: string, token: string): Promise<boolean> {
  try {
    const BM = REVORA_BUSINESS_ID;
    if (!BM) return false;
    const [shared, owned] = await Promise.all([idSet(`${BM}/client_pages`, token), idSet(`${BM}/owned_pages`, token)]);
    if (!shared.has(pageId) && !owned.has(pageId)) return false;
    if ((await idSet("me/assigned_pages", token)).has(pageId)) return false;
    const me = await graph("me?fields=id", token);
    if (!me?.id) return false;
    for (const tasks of [["ADVERTISE", "ANALYZE", "CREATE_CONTENT", "MODERATE", "MESSAGING", "MANAGE_LEADS"], ["ADVERTISE", "ANALYZE"]]) {
      const r = await fetch(`${GRAPH}/${pageId}/assigned_users`, { method: "POST", body: new URLSearchParams({ user: String(me.id), tasks: JSON.stringify(tasks), business: BM, access_token: token }) }).then((x)=>x.json()).catch(()=>({}));
      if (r?.success === true) return true;
      console.error("assign system user to Page failed:", pageId, JSON.stringify(r?.error ?? r));
    }
  } catch (e) { console.error("ensureBotAssigned:", e); }
  return false;
}
