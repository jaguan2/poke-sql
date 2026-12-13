import { TypeBadge, isPokemonType } from "../pokemon/TypeBadge";
import { useEffect, useMemo, useRef, useState } from "react";
import type { SqlValue } from "sql.js";
import type { QueryResult } from "../sql/types";
import "./ResultsTable.css";

const PAGE_SIZE = 500;

function Cell({ column, value }: { column: string; value: SqlValue }) {
  if (value === null) return <span className="cell-null">NULL</span>;
  if (value instanceof Uint8Array) return <span className="cell-null">&lt;blob&gt;</span>;

  const text = String(value);
  const sprite = text.match(/^https:\/\/raw\.githubusercontent\.com\/PokeAPI\/sprites\/master\/sprites\/pokemon\/(\d+)\.png$/)
    ?? text.match(/^sprites\/(\d+)\.png$/);
  if (column.endsWith("sprite_url") && sprite) {
    return <img className="sprite" src={`${import.meta.env.BASE_URL}sprites/${sprite[1]}.png`} alt="" loading="lazy" width={48} height={48}
      onError={event => { const fallback = new URL(`${import.meta.env.BASE_URL}sprites/items/poke-ball.png`, location.href).href; if (event.currentTarget.src !== fallback) event.currentTarget.src = fallback; }} />;
  }
  if (column.toLowerCase().includes("type") && isPokemonType(text)) return <TypeBadge type={text} />;
  return <span className={typeof value === "number" ? "cell-num" : undefined}>{text}</span>;
}

function searchableText(value: SqlValue) {
  if (value === null) return "null";
  if (value instanceof Uint8Array) return "<blob>";
  return String(value).toLowerCase();
}

export function ResultsTable({ result, searchable }: { result: QueryResult; searchable: boolean }) {
  const [view, setView] = useState({ result, page: 0, filter: "" });
  const page = view.result === result ? view.page : 0;
  const filter = view.result === result && searchable ? view.filter : "";
  const needle = filter.trim().toLowerCase();
  // Filter the fetched set before paging. Never submit a second query or alter
  // the original rows used for grading, including duplicates and nulls.
  const matches = useMemo(() => needle
    ? result.values.filter(row => row.some(value => searchableText(value).includes(needle)))
    : result.values, [result, needle]);
  const search = useRef<HTMLInputElement>(null);
  const changeFilter = (filter: string) => setView({ result, page: 0, filter });
  const changePage = (page: number) => setView({ result, page, filter });
  const scroll = useRef<HTMLDivElement>(null);
  useEffect(() => { scroll.current?.scrollTo({ top: 0 }); }, [page, matches]);
  const start = page * PAGE_SIZE;
  const rows = matches.slice(start, start + PAGE_SIZE);
  const notes: string[] = [];
  if (result.truncated) {
    notes.push("query stopped early — add a LIMIT clause to control the result size");
  }
  return (
    <div className="result-block">
      {searchable && result.values.length > 1 && <div className="result-filter">
        <input ref={search} type="search" aria-label="Filter result rows" placeholder="Filter rows across all columns"
          value={filter} onChange={event => changeFilter(event.currentTarget.value)}
          onKeyDown={event => {
            if (event.key === "Escape" && filter) {
              event.preventDefault();
              event.stopPropagation();
              changeFilter("");
            }
          }} />
        {filter && <button type="button" className="btn" onClick={() => { changeFilter(""); search.current?.focus(); }}>Clear filter</button>}
        <span role="status">{needle && (matches.length
          ? `${matches.length.toLocaleString()} of ${result.values.length.toLocaleString()} rows`
          : "No matching rows")}{result.truncated && (needle ? " · Fetched rows only" : "Fetched rows only")}</span>
      </div>}
      {matches.length > PAGE_SIZE && <nav className="result-pagination" aria-label="Result pages">
        <button className="btn" disabled={page === 0} onClick={() => changePage(page - 1)}>Previous rows</button>
        <span role="status">Rows {start + 1}–{start + rows.length} of {matches.length.toLocaleString()}{result.truncated && !needle ? "+" : ""}</span>
        <button className="btn" disabled={start + PAGE_SIZE >= matches.length} onClick={() => changePage(page + 1)}>Next rows</button>
      </nav>}
      <div className="table-scroll" ref={scroll} tabIndex={0} role="region" aria-label="Query results">
        <table>
          <thead>
            <tr>
              {result.columns.map((c, i) => (
                <th key={i} scope="col">{c}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((row, ri) => (
              <tr key={ri}>
                {row.map((v, ci) => (
                  <td key={ci}>
                    <Cell column={result.columns[ci]} value={v} />
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {notes.length > 0 && <div className="row-cap-note">{notes.join("; ")}</div>}
    </div>
  );
}
