import { HomeView } from "@catalog/site-view";
import { catalog, site } from "./data";
import { Unavailable } from "./unavailable";
export default async function Home() {
  const [entries, data] = await Promise.all([catalog(), site()]);
  return (
    <>
      {!entries && <Unavailable path="/" />}
      <HomeView page={data.home} entries={entries ?? []} />
    </>
  );
}
