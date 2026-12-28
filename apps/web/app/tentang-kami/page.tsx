import { AboutView } from "@catalog/site-view";
import { site } from "../data";
export default async function About() {
  const data = await site();
  return <AboutView page={data.about} instagram={data.contacts.instagram} />;
}
