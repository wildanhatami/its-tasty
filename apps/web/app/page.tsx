import { HomeView } from "@catalog/site-view";
import { catalog, site } from "./data";
export default async function Home() {
  const [entries, data] = await Promise.all([catalog(), site()]);
  return <HomeView page={data.home} entries={entries ?? []} />;
}
