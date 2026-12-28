import Image from "next/image";
import { ArrowRight, Flower2 } from "lucide-react";
import hero from "./bakery.webp";
import { catalog } from "./data";
import Cards from "./cards";
export default async function Home() {
  const entries = await catalog();
  const visible = !!entries?.length;
  return (
    <div className="wrap">
      <section className="hero">
        <div>
          <div className="eyebrow">
            <Flower2 size={18} /> Sepatan, Tangerang
          </div>
          <h1>
            Kue pilihan untuk <em>hari terbaikmu.</em>
          </h1>
          <p>
            Dari bento cake hingga burnt cheesecake, kami membuat kue untuk
            merayakan hari istimewa dan menemani sore biasa.
          </p>
          <a className="btn" href={visible ? "/katalog" : "/tentang-kami"}>
            {visible ? "Lihat katalog" : "Tentang kami"}{" "}
            <ArrowRight size={18} />
          </a>
        </div>
        <Image
          src={hero}
          alt="Kue cokelat dengan hiasan krim dan cokelat leleh"
          unoptimized
          preload
        />
      </section>
      {visible && (
        <section className="latest">
          <h2>Terbaru dari dapur kami</h2>
          <Cards entries={entries} limit={3} />
        </section>
      )}
    </div>
  );
}
