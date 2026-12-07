"use server";

import { redirect } from "next/navigation";
import { checkLocale, str } from "@/lib/page";
import { createClient } from "@/lib/supabase/server";

export async function createVenue(langArg: string, form: FormData) {
  const lang = checkLocale(langArg);
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) redirect(`/${lang}/login`);

  const name = str(form, "name");
  if (!name) redirect(`/${lang}/venues/new?error=name`);
  const description = str(form, "description");

  const { error } = await supabase.from("venues").insert({
    owner_id: auth.user.id,
    name,
    address: str(form, "address") || null,
    district: str(form, "district") || null,
    description: description ? { [lang]: description } : {},
  });

  if (error) {
    console.error("venue insert failed", error.message);
    redirect(`/${lang}/venues/new?error=save`);
  }
  redirect(`/${lang}/account?venue=sent`);
}
