import Form from "next/form";
import Image from "next/image";
import Link from "next/link";
import ObjectCard from "./objectCard";
import { listingLabels, type ObjectListing } from "./objects";
import { modalities } from "@/src/utils/artifactDetails";
import type { CatalogFilters } from "@/src/server/catalog";

const filtersStyle =
  "inline-flex h-11 items-center gap-2 rounded-xl border border-line px-4 text-sm font-medium text-ink";
const activeStyle = "border-teal bg-mint font-semibold";

function catalogUrl(filters: CatalogFilters) {
  const params = new URLSearchParams();
  for (const [key, value] of [
    ["q", filters.query],
    ["localidade", filters.city],
    ["categoria", filters.category],
    ["tipo", filters.type],
    ["preco", filters.price],
    ["disponibilidade", filters.status],
    ["ordem", filters.order],
    ["pagina", filters.page > 1 ? String(filters.page) : ""],
  ]) {
    if (value) params.set(key, value);
  }
  return params.size ? "/explorar?" + params.toString() : "/explorar";
}

type Results = {
  items: ObjectListing[];
  total: number;
  page: number;
  pages: number;
  cities: string[];
  categories: string[];
};

export default function CatalogView({
  filters,
  items,
  total,
  page,
  pages,
  cities,
  categories,
}: { filters: CatalogFilters } & Results) {
  const current = { ...filters, page };
  return (
    <>
      <Form
        key={catalogUrl(current)}
        action="/explorar"
        role="search"
        className="grid gap-5"
      >
        <input type="hidden" name="tipo" value={filters.type} />
        <div className="grid gap-2">
          <label htmlFor="pesquisa-objeto" className="text-sm font-semibold">
            Encontra o que precisas
          </label>
          <div className="catalog-search">
            <Image src="/assets/search-lg.svg" width={24} height={24} alt="" />
            <input
              id="pesquisa-objeto"
              name="q"
              maxLength={100}
              type="search"
              placeholder="O que estás à procura?"
              defaultValue={filters.query}
            />
            <label>
              <Image src="/assets/map-pin.svg" width={20} height={20} alt="" />
              <select
                name="localidade"
                aria-label="Localização"
                defaultValue={filters.city}
              >
                <option value="">Todas as localidades</option>
                {cities.map((city) => (
                  <option key={city}>{city}</option>
                ))}
              </select>
            </label>
            <button type="submit" className="primary">
              Pesquisar
            </button>
          </div>
        </div>
        <div className="flex flex-wrap justify-between gap-3">
          <nav
            className="flex flex-wrap gap-2"
            aria-label="Modalidade de partilha"
          >
            {[
              { id: "", label: "Todos", icon: "" },
              ...modalities.map((m) => ({ ...m, label: listingLabels[m.id] })),
            ].map(({ id, icon, label }) => (
              <Link
                key={id}
                href={catalogUrl({ ...filters, type: id, page: 1 })}
                aria-current={filters.type === id ? "true" : undefined}
                className={
                  filtersStyle + (filters.type === id ? " " + activeStyle : "")
                }
              >
                {icon && <Image src={icon} width={18} height={18} alt="" />}
                {label}
              </Link>
            ))}
          </nav>
          <div className="filter-row">
            <select
              name="categoria"
              aria-label="Categoria"
              defaultValue={filters.category}
            >
              <option value="">Categoria</option>
              {categories.map((category) => (
                <option key={category}>{category}</option>
              ))}
            </select>
            <select
              name="preco"
              aria-label="Preço"
              defaultValue={filters.price}
            >
              <option value="">Preço</option>
              <option value="gratis">Grátis</option>
              <option value="pago">Pago</option>
            </select>
            <select
              name="disponibilidade"
              aria-label="Disponibilidade"
              defaultValue={filters.status}
            >
              <option value="">Disponibilidade</option>
              <option value="ativo">Disponível</option>
              <option value="indisponivel">Indisponível</option>
              <option value="concluido">Concluído</option>
            </select>
            <button type="submit" className={filtersStyle}>
              Aplicar filtros
            </button>
            <Link href="/explorar" className="text-sm underline">
              Limpar filtros
            </Link>
          </div>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-baseline gap-3">
            <h2>À tua volta</h2>
            <span className="text-sm text-muted" role="status">
              {total} {total === 1 ? "objeto" : "objetos"}{" "}
              {filters.city && "em " + filters.city}
            </span>
          </div>
          <label className="filter-row text-sm text-muted">
            Ordenar por
            <select name="ordem" defaultValue={filters.order}>
              <option value="">Mais recentes</option>
              <option value="az">Nome (A–Z)</option>
            </select>
          </label>
        </div>
      </Form>
      <section className="grid gap-5" aria-label="Artefactos encontrados">
        {items.length > 0 ? (
          <div className="catalog-grid">
            {items.map((object) => (
              <ObjectCard object={object} key={object.id} />
            ))}
          </div>
        ) : (
          <p className="panel">
            {Object.values(filters).some(
              (value) => typeof value === "string" && value,
            )
              ? "Nenhum artefacto corresponde à tua pesquisa."
              : "A comunidade ainda não publicou artefactos."}
          </p>
        )}
        <div className="flex flex-wrap justify-between gap-2 text-sm text-muted">
          <span>
            A mostrar {items.length} de {total} objetos
          </span>
          {pages > 1 && (
            <nav aria-label="Paginação" className="flex items-center gap-3">
              {page > 1 && (
                <Link
                  className={filtersStyle}
                  href={catalogUrl({ ...current, page: page - 1 })}
                >
                  Anterior
                </Link>
              )}
              <span>
                Página {page} de {pages}
              </span>
              {page < pages && (
                <Link
                  className={filtersStyle}
                  href={catalogUrl({ ...current, page: page + 1 })}
                >
                  Seguinte
                </Link>
              )}
            </nav>
          )}
        </div>
      </section>
    </>
  );
}
