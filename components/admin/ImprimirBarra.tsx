"use client";

import { useEffect } from "react";
import Link from "next/link";
import { ChevronLeft, Printer } from "lucide-react";

// Barra de arriba de /admin/despacho/imprimir. No sale en el papel
// (`print:hidden`). Al abrir la página lanza el diálogo de imprimir solo;
// el botón queda por si se cierra el diálogo y se quiere volver a imprimir.
export default function ImprimirBarra({ volverA }: { volverA: string }) {
  useEffect(() => {
    // Un respiro para que la fuente y la tabla estén pintadas antes de que
    // el navegador congele la página para la vista previa.
    const t = setTimeout(() => window.print(), 400);
    return () => clearTimeout(t);
  }, []);

  return (
    <div className="print:hidden flex items-center justify-between gap-3 bg-gray-900 text-white px-4 py-2.5 text-sm">
      <Link href={volverA} className="inline-flex items-center gap-1 text-gray-300 hover:text-white">
        <ChevronLeft size={14} /> Volver al despacho
      </Link>
      <button
        type="button"
        onClick={() => window.print()}
        className="inline-flex items-center gap-1.5 bg-orange-600 hover:bg-orange-500 text-white font-bold text-xs px-3 py-1.5 rounded-md"
      >
        <Printer size={13} /> Imprimir
      </button>
    </div>
  );
}
