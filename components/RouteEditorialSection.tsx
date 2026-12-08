import Link from "next/link";
import type { ReactNode } from "react";
import type { Route } from "@/lib/types";
import { fillEditorialTokens, type RouteEditorial } from "@/lib/route-editorial";

// Seccion "How to get from X to Y" con el contenido editorial de las rutas
// mas vendidas (lib/route-editorial.ts). Sustituye la tabla generica de
// RouteDetail en las rutas que tienen texto propio: las opciones de
// transporte explicadas una por una (H3 numerados), la tabla comparativa y
// la recomendacion. Los precios del shuttle privado salen de la ruta viva.

type Props = {
  route: Route;
  editorial: RouteEditorial;
  originName: string;
  destName: string;
};

const INLINE_RE = /(\*\*[^*]+\*\*|\[[^\]]+\]\(\/[^)\s]+\))/g;

/** Renderiza **negrita** y enlaces [texto](/ruta) de los textos editoriales. */
function renderInline(text: string): ReactNode[] {
  return text.split(INLINE_RE).map((part, i) => {
    if (part.startsWith("**") && part.endsWith("**")) {
      return (
        <strong key={i} className="font-semibold text-slate-900">
          {part.slice(2, -2)}
        </strong>
      );
    }
    const link = /^\[([^\]]+)\]\((\/[^)\s]+)\)$/.exec(part);
    if (link) {
      return (
        <Link key={i} href={link[2]} className="text-orange-600 hover:text-orange-700 underline underline-offset-2">
          {link[1]}
        </Link>
      );
    }
    return part;
  });
}

function Stars({ n }: { n: number }) {
  return (
    <span aria-label={`${n} out of 5`} className="text-amber-500 tracking-tight">
      {"★".repeat(n)}
      <span className="text-slate-300">{"★".repeat(5 - n)}</span>
    </span>
  );
}

export default function RouteEditorialSection({ route, editorial, originName, destName }: Props) {
  const fill = (t: string) =>
    fillEditorialTokens(t, {
      p1: route.precio1a6,
      p2: route.precio7a9,
      p3: route.precio10a12,
      origin: originName,
      dest: destName,
    });

  return (
    <section className="mb-12">
      <h2 className="text-2xl font-bold text-blue-900 mb-4">
        How to get from {originName} to {destName}
      </h2>
      {editorial.intro.map((p, i) => (
        <p key={i} className="text-slate-600 leading-relaxed mb-4">
          {renderInline(fill(p))}
        </p>
      ))}

      <div className="space-y-6 mt-6 mb-8">
        {editorial.options.map((opt, i) => (
          <article
            key={opt.name}
            className={`rounded-xl border p-5 md:p-6 ${
              opt.ours ? "border-orange-200 bg-orange-50/50" : "border-slate-200 bg-white"
            }`}
          >
            <h3 className="text-lg font-bold text-blue-900 mb-2">
              {i + 1}. {opt.name}{" "}
              <span className="font-medium text-slate-500">({fill(opt.cost)})</span>
            </h3>
            {opt.details ? (
              <p className="text-slate-600 leading-relaxed mb-3">{renderInline(fill(opt.details))}</p>
            ) : null}
            <ul className="text-sm text-slate-600 space-y-1.5">
              <li>
                <span className="font-semibold text-slate-900">Cost:</span> {renderInline(fill(opt.cost))}
              </li>
              <li>
                <span className="font-semibold text-slate-900">Time:</span> {renderInline(fill(opt.time))}
              </li>
              <li>
                <span className="font-semibold text-slate-900">Pros:</span> {renderInline(fill(opt.pros))}
              </li>
              <li>
                <span className="font-semibold text-slate-900">Cons:</span> {renderInline(fill(opt.cons))}
              </li>
              <li>
                <span className="font-semibold text-slate-900">Best for:</span> {renderInline(fill(opt.bestFor))}
              </li>
            </ul>
          </article>
        ))}
      </div>

      <h3 className="text-xl font-bold text-blue-900 mb-3">Quick comparison</h3>
      <div className="overflow-x-auto mb-8 rounded-xl border border-slate-200">
        <table className="w-full min-w-[640px] bg-white text-sm">
          <thead>
            <tr className="bg-orange-50 text-left text-blue-900">
              <th scope="col" className="p-4 font-semibold">Option</th>
              <th scope="col" className="p-4 font-semibold">Price</th>
              <th scope="col" className="p-4 font-semibold">Travel time</th>
              <th scope="col" className="p-4 font-semibold">Comfort</th>
              <th scope="col" className="p-4 font-semibold">Door-to-door</th>
            </tr>
          </thead>
          <tbody className="text-slate-600">
            {editorial.options.map((opt) => (
              <tr
                key={opt.name}
                className={`border-t border-slate-200 ${opt.ours ? "bg-orange-50/40" : ""}`}
              >
                <td className="p-4 font-semibold text-slate-900">{opt.name}</td>
                <td className="p-4">{fill(opt.cost)}</td>
                <td className="p-4">{fill(opt.time)}</td>
                <td className="p-4">
                  <Stars n={opt.comfort} />
                </td>
                <td className="p-4">{opt.doorToDoor}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <h3 className="text-xl font-bold text-blue-900 mb-3">{editorial.verdictHeading}</h3>
      {editorial.verdict.map((p, i) => (
        <p key={i} className="text-slate-600 leading-relaxed mb-4">
          {renderInline(fill(p))}
        </p>
      ))}

      {editorial.extras?.map((extra) => (
        <div key={extra.heading} className="mt-8">
          <h3 className="text-xl font-bold text-blue-900 mb-3">{extra.heading}</h3>
          {extra.paragraphs.map((p, i) => (
            <p key={i} className="text-slate-600 leading-relaxed mb-4">
              {renderInline(fill(p))}
            </p>
          ))}
        </div>
      ))}
    </section>
  );
}
