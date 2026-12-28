import { Flower2 } from "lucide-react";
export default function About() {
  return (
    <article className="story wrap">
      <div className="eyebrow">
        <Flower2 size={18} /> Tentang kami
      </div>
      <h1>
        Dari dapur kecil di <em>Sepatan.</em>
      </h1>
      <p>
        It’s Tasty adalah dapur kue rumahan di Pisangan Jaya, Tangerang. Kami
        suka bagaimana satu kotak kecil bisa membuat orang berkumpul, memotong
        kue, lalu berbagi cerita.
      </p>
      <p>
        Kami membuat bento cake untuk perayaan kecil dan burnt cheesecake dengan
        permukaan karamel serta bagian tengah yang lembut. Untuk mengenal dapur
        kami lebih dekat, sapa kami di Instagram.
      </p>
      <a className="btn" href="https://www.instagram.com/itstasty.id/">
        @itstasty.id
      </a>
    </article>
  );
}
