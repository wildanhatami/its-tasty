export type PageData = {
  section: "home" | "about";
  title: string;
  accent: string;
  body: string;
  location: string;
  gallery: string;
  photo: string | null;
  alt: string;
  revision: number;
};
export type Contacts = {
  slogan: string;
  service?: string;
  address: string;
  maps: string;
  whatsapp: string;
  instagram: string;
  tiktok: string;
  revision: number;
};
export type Site = { home: PageData; about: PageData; contacts: Contacts };
export type Section = keyof Site;
export const sectionNames = {
  home: "Beranda",
  about: "Tentang Kami",
  contacts: "Kontak & Footer",
};
export const sizes = [480, 960, 1440];
export const sitePath = (id: string, size: number) =>
  "/media/" + id + "/" + size + ".webp";

// Cadangan lokal bila koneksi terputus. Jangan tampilkan tautan kontak yang mungkin sudah berubah.
export const fallback: Site = {
  home: {
    section: "home",
    title: "Kue pilihan untuk",
    accent: "hari terbaikmu.",
    body: "Dari bento cake hingga burnt cheesecake, kami membuat kue untuk merayakan hari istimewa dan menemani sore biasa.",
    location: "Sepatan, Tangerang",
    gallery: "Terbaru dari dapur kami",
    photo: null,
    alt: "Kue cokelat dengan hiasan krim dan cokelat leleh",
    revision: 0,
  },
  about: {
    section: "about",
    title: "Dari dapur kecil di",
    accent: "Sepatan.",
    body: "It’s Tasty adalah dapur kue rumahan di Pisangan Jaya, Tangerang. Kami suka bagaimana satu kotak kecil bisa membuat orang berkumpul, memotong kue, lalu berbagi cerita.",
    location: "",
    gallery: "",
    photo: null,
    alt: "",
    revision: 0,
  },
  contacts: {
    slogan: "Kue rumahan dari Sepatan, Tangerang.",
    address: "",
    maps: "",
    instagram: "",
    tiktok: "",
    whatsapp: "",
    revision: 0,
  },
};

export const fields = {
  title: ["Judul utama", 72],
  accent: ["Bagian judul berwarna", 48],
  location: ["Lokasi singkat", 60],
  body: ["Cerita", 3200],
  gallery: ["Judul galeri", 80],
  alt: ["Deskripsi foto untuk pembaca layar", 160],
  service: ["Informasi layanan (opsional)", 500],
  slogan: ["Slogan", 120],
  address: ["Alamat dapur", 300],
  maps: ["Tautan Google Maps", 1024],
  whatsapp: ["Nomor WhatsApp", 24],
  instagram: ["Nama akun Instagram", 30],
  tiktok: ["Nama akun TikTok", 24],
} as const;
export type Field = keyof typeof fields;
export const forms: Record<Section, Field[]> = {
  home: ["location", "title", "accent", "body", "gallery", "alt"],
  about: ["title", "accent", "body", "alt"],
  contacts: [
    "slogan",
    "service",
    "address",
    "maps",
    "whatsapp",
    "instagram",
    "tiktok",
  ],
};
export type Values = Partial<Record<Field, string>>;
export function valuesFor(data: Site, section: Section) {
  const source = data[section] as Values;
  return Object.fromEntries(
    forms[section].map((k) => [k, source[k] ?? ""]),
  ) as Values;
}
export function limit(section: Section, k: Field) {
  return k === "body" && section === "home" ? 360 : fields[k][1];
}
export const validMaps = (s: string) =>
  /^https:\/\/(maps\.app\.goo\.gl\/[\w-]+(\?[^\s]*)?|(www\.)?google\.com\/maps\/[^\s]+)$/.test(
    s,
  ) &&
  !s.includes("\\") &&
  !s.includes("/../");
export function validate(section: Section, values: Values, hasImage: boolean) {
  const errors: Values = {},
    clean: Values = {};
  for (const k of forms[section]) {
    let s = typeof values[k] === "string" ? values[k].trim() : "";
    if (k === "instagram" || k === "tiktok") s = s.replace(/^@/, "");
    if (k === "whatsapp") s = s.replace(/^\+/, "").replace(/[\s()-]/g, "");
    if (k === "alt" && !hasImage) s = "";
    clean[k] = s;
    if (!s && k !== "accent" && k !== "service" && !(k === "alt" && !hasImage))
      errors[k] = "Kolom ini wajib diisi.";
    else if (s.length > limit(section, k))
      errors[k] = "Maksimal " + limit(section, k) + " karakter.";
    else if (k === "maps" && !validMaps(s))
      errors[k] =
        "Gunakan tautan https://maps.app.goo.gl/ atau https://www.google.com/maps/.";
    else if (k === "whatsapp" && !/^[1-9]\d{7,14}$/.test(s))
      errors[k] = "Gunakan kode negara, misalnya 6281234567890.";
    else if (
      (k === "instagram" || k === "tiktok") &&
      (!/^\w[\w.]*$/.test(s) || s.endsWith(".") || s.includes(".."))
    )
      errors[k] = "Masukkan nama akun tanpa alamat situs.";
  }
  return { clean, errors };
}
