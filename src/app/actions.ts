"use server";
import { redirect } from "next/navigation";
import { getStore } from "@/lib/db";
import { sendMatchFound } from "@/lib/email";
import { activeMatch, findTwin, otherId } from "@/lib/match";

async function lookForTwin(personId: string) {
  const store = getStore();
  const p = await store.personById(personId);
  if (!p) return;
  const found = await findTwin(p);
  if (found) await Promise.all([sendMatchFound(p, found.twin), sendMatchFound(found.twin, p)]);
}

export async function reportMatch(formData: FormData) {
  const token = String(formData.get("token") || "");
  const store = getStore();
  const me = await store.personByToken(token);
  if (!me) redirect("/");
  const match = activeMatch(await store.matchesFor(me.id));
  if (match) {
    await store.reportMatch(match.id, me.id);
    // Keep looking for both people (the reported pair is never matched again).
    await lookForTwin(me.id);
    await lookForTwin(otherId(match, me.id));
  }
  redirect(`/s/${token}/reported`);
}

export async function unsubscribe(formData: FormData) {
  const token = String(formData.get("token") || "");
  const store = getStore();
  const me = await store.personByToken(token);
  if (me) await store.setUnsubscribed(me.id);
  redirect(`/u/${token}?done=unsubscribed`);
}

export async function deleteMyData(formData: FormData) {
  const token = String(formData.get("token") || "");
  const store = getStore();
  const me = await store.personByToken(token);
  if (me) {
    const match = activeMatch(await store.matchesFor(me.id));
    await store.deletePerson(me.id);
    if (match) await lookForTwin(otherId(match, me.id));
  }
  redirect(`/u/${token}?done=deleted`);
}
