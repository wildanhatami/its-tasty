import TestimonialManagement from "@/components/admin/TestimonialManagement";
import { getAllTestimonials } from "@/lib/notion";

export const dynamic = "force-dynamic";

export default async function AdminTestimonialsPage() {
  const testimonials = await getAllTestimonials();

  return (
    <div>
      <div className="mb-6">
        <h2 className="font-serif text-2xl font-bold text-brand-brown">
          Kelola Testimoni
        </h2>
        <p className="text-sm text-brand-gray mt-1">
          Lihat semua testimoni, tampilkan/sembunyikan di halaman publik, tambah,
          atau hapus. Perubahan tersimpan langsung ke Notion Testimonials Database.
        </p>
      </div>
      <TestimonialManagement initialTestimonials={testimonials} />
    </div>
  );
}