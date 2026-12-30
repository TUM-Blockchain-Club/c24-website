import { fetchSessions } from "@/util/contentful";
import Now from "@/app/now/now";

export default async function NowPage() {
  const sessions = await fetchSessions();

  return (
    <Now
      sessions={sessions}
      simulatedDate={new Date("2024-09-12T09:00:00+02:00")}
    />
  );
}
