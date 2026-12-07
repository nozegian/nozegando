"use server";

import { redirect } from "next/navigation";
import { checkLocale, str } from "@/lib/page";
import { createClient } from "@/lib/supabase/server";
import { isUuid } from "@/lib/venues";

async function client(lang: string) {
  const supabase = await createClient();
  const { data } = await supabase.auth.getUser();
  if (!data.user) redirect(`/${lang}/login`);
  return supabase;
}

/** Link a promoter to the venue with the code they find on their account page. */
export async function linkPromoter(langArg: string, venueId: string, form: FormData) {
  const lang = checkLocale(langArg);
  const back = `/${lang}/venues/${venueId}`;
  const code = str(form, "code").toLowerCase();
  if (!isUuid(code)) redirect(`${back}?error=code#promoters`);

  const supabase = await client(lang);
  const { error } = await supabase.from("venue_promoters").insert({ venue_id: venueId, promoter_id: code });
  if (error) redirect(`${back}?error=code#promoters`);
  redirect(`${back}?linked=1#promoters`);
}

export async function updatePromoterLink(langArg: string, venueId: string, form: FormData) {
  const lang = checkLocale(langArg);
  const promoterId = str(form, "promoter_id");
  const action = str(form, "action");
  const supabase = await client(lang);

  const link = supabase.from("venue_promoters");
  const { error } =
    action === "remove"
      ? await link.delete().eq("venue_id", venueId).eq("promoter_id", promoterId)
      : await link.update({ active: action === "resume" }).eq("venue_id", venueId).eq("promoter_id", promoterId);
  if (error) console.error("promoter link update failed", error.message);
  redirect(`/${lang}/venues/${venueId}?updated=1#promoters`);
}
