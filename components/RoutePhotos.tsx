import NextImage from "next/image";
import { Camera } from "lucide-react";
import type { RoutePhoto } from "@/lib/route-photos";

/**
 * Galería de fotos reales de la ruta (lib/route-photos.ts). No se dibuja
 * mientras la ruta no tenga fotos — nada de cajas vacías en producción.
 */
export default function RoutePhotos({
  photos,
  originName,
  destName,
}: {
  photos: RoutePhoto[];
  originName: string;
  destName: string;
}) {
  if (photos.length === 0) return null;

  return (
    <section className="mb-12" aria-labelledby="route-photos-heading">
      <div className="flex items-center gap-3 mb-6">
        <div className="w-10 h-10 rounded-xl bg-orange-50 border border-slate-200 flex items-center justify-center">
          <Camera size={20} className="text-orange-600" />
        </div>
        <h2 id="route-photos-heading" className="text-2xl font-bold text-blue-900">
          Photos from the drive: {originName} to {destName}
        </h2>
      </div>
      <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {photos.map((p) => (
          <figure key={p.src} className="rounded-2xl overflow-hidden border border-slate-200 bg-white">
            <div className="relative aspect-[4/3] bg-slate-100">
              <NextImage
                src={p.src}
                alt={p.alt}
                fill
                sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw"
                className="object-cover"
              />
            </div>
            {p.caption ? (
              <figcaption className="px-4 py-3 text-xs text-slate-500">{p.caption}</figcaption>
            ) : null}
          </figure>
        ))}
      </div>
    </section>
  );
}
