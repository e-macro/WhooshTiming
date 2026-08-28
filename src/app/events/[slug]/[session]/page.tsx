import type { Metadata } from "next";
import RaceClient from "./race.client";
import { ApiError, openf1 } from "@/lib/api/openf1";
import { notFound } from "next/navigation";

type Props = { params: Promise<{ session: string, slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { session, slug } = await params
  const sessionInfo = await openf1.session(Number(session))
  .catch((e) => {
    if (e instanceof ApiError && e.status === 404) {
      notFound()
    } 
    throw e
  })
  if(sessionInfo[0].meeting_key !== Number(slug)) {
    notFound()
  }
  
  return {
    title: `${sessionInfo[0].circuit_short_name} ${sessionInfo[0].year} · сесія "${sessionInfo[0].session_name}"`,
    description: `${sessionInfo[0].circuit_short_name} ${sessionInfo[0].year} ${sessionInfo[0].session_name} - дивись наживо або через контроль повтору будь-який момент протягом самої сесії!`,
  }
}
// Server component: resolves the slug (session_key), later will prefetch
// session meta on the server and pass it down.
export default async function RacePage({ params }: Props) {
  const { session, slug } = await params;
  if((await openf1.session(Number(session)))[0].meeting_key !== Number(slug)) {
    notFound()
  }
  return <RaceClient sessionKey={session} slug={slug}/>;
}
