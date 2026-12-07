"use server";

import { redirect } from "next/navigation";
import { checkLocale, str } from "@/lib/page";
import { isGenre } from "@/lib/genres";
import { createClient } from "@/lib/supabase/server";

/** Approve or reject a venue or promoter. The database only lets admins change the status. */
export async function setApproval(langArg: string, form: FormData) {
  const lang = checkLocale(langArg);
  const kind = str(form, "kind");
  const id = str(form, "id");
  const decision = str(form, "decision");
  if ((kind !== "venues" && kind !== "promoters") || (decision !== "approved" && decision !== "rejected")) {
    redirect(`/${lang}/admin`);
  }

  const supabase = await createClient();
  const { error } = await supabase.from(kind).update({ status: decision }).eq("id", id);
  if (error) console.error("approval failed", error.message);
  redirect(`/${lang}/admin?done=1`);
}

function listingFields(form: FormData) {
  const description: Record<string, string> = {};
  for (const lang of ["es", "it", "en"]) {
    const value = str(form, `description_${lang}`);
    if (value) description[lang] = value;
  }
  const website = str(form, "website");
  return {
    name: str(form, "name"),
    address: str(form, "address") || null,
    district: str(form, "district") || null,
    genres: form.getAll("genres").map(String).filter(isGenre),
    description,
    website: /^https?:\/\//i.test(website) ? website : null,
    instagram: str(form, "instagram").replace(/^@/, "") || null,
  };
}

/** Admin adds a club listing managed by Nozegando (no owner), visible straight away. */
export async function createListing(langArg: string, form: FormData) {
  const lang = checkLocale(langArg);
  const fields = listingFields(form);
  if (!fields.name) redirect(`/${lang}/admin?error=name#add`);

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("venues")
    .insert({ ...fields, owner_id: null, status: "approved" })
    .select("id")
    .single();
  if (error || !data) {
    console.error("listing insert failed", error?.message);
    redirect(`/${lang}/admin?error=save#add`);
  }
  redirect(`/${lang}/venues/${data.id}?created=1`);
}

/** Admin edits a club's details. The database only lets admins and the club's owner do it. */
export async function updateListing(langArg: string, venueId: string, form: FormData) {
  const lang = checkLocale(langArg);
  const back = `/${lang}/venues/${venueId}`;
  const fields = listingFields(form);
  if (!fields.name) redirect(`${back}?error=name#listing`);

  const supabase = await createClient();
  const { error } = await supabase.from("venues").update(fields).eq("id", venueId);
  if (error) {
    console.error("listing update failed", error.message);
    redirect(`${back}?error=save#listing`);
  }
  redirect(`${back}?saved=1#listing`);
}

/** Admin shows or hides a club: hidden clubs keep their data but users don't see them. */
export async function setListingVisibility(langArg: string, venueId: string, form: FormData) {
  const lang = checkLocale(langArg);
  const status = str(form, "visible") === "1" ? "approved" : "rejected";
  const supabase = await createClient();
  const { error } = await supabase.from("venues").update({ status }).eq("id", venueId);
  if (error) console.error("visibility update failed", error.message);
  redirect(`/${lang}/venues/${venueId}?saved=1#listing`);
}

/** Admin deletes a club and everything attached to it, after an explicit confirmation. */
export async function deleteListing(langArg: string, venueId: string, form: FormData) {
  const lang = checkLocale(langArg);
  if (str(form, "confirm") !== "1") redirect(`/${lang}/venues/${venueId}#listing`);
  const supabase = await createClient();
  const { error } = await supabase.from("venues").delete().eq("id", venueId);
  if (error) {
    console.error("listing delete failed", error.message);
    redirect(`/${lang}/venues/${venueId}?error=save#listing`);
  }
  redirect(`/${lang}/admin?done=1`);
}
