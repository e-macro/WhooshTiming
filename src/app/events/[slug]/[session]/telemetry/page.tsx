import { ApiError, openf1 } from "@/lib/api/openf1";
import TelemetryClient from "./telemetry.client";
import type { Metadata } from "next";
import { notFound } from "next/navigation";

type Props = { params: Promise<{ session: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
    const { session } = await params
    const sessionInfo = await openf1.session(Number(session))
    .catch((e) => {
        if (e instanceof ApiError && e.status === 404) {
            notFound()
        } 
        throw e
    })
    
    return {
        title: `${sessionInfo[0].circuit_short_name} ${sessionInfo[0].year} · телеметрія сесії "${sessionInfo[0].session_name}"`,
        description: `${sessionInfo[0].circuit_short_name} ${sessionInfo[0].year} ${sessionInfo[0].session_name} - сторінка телеметрії, дозволяє аналізувати швидкість, газ та гальма кожного пілота протягом усієї сесії по колах`,
    } 
}

export default async function TelemetryPage({ params }: Props) {
    const { session } = await params;
    const sessionInfo = await openf1.session(Number(session))
    return (
        <TelemetryClient sessionKey={session} sessionType={sessionInfo[0].session_type}/>
    )
}