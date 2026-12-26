"use client";

import { useMapZoom } from "./useMapZoom";
import React, { useState } from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { Panel, StateBlock } from "@/components/ui/primitives";
import type { GraphEdge, GraphNode } from "@/app/api/graph/route";
import { getLang, t } from "@/lib/i18n";
import styles from "./tree.module.css";

const colors = {
  Project: "#5145b8", Dataset: "#03669a", Experiment: "#08675c",
  Manuscript: "#7137a8", Journal: "#984209", Innovation: "#237338",
};

const verbs: Record<string, string[]> = {
  "used in": ["Used in", "Uses", "Dipakai di", "Memakai"],
  runs: ["Runs", "Run by", "Menjalankan", "Dijalankan oleh"],
  evaluates: ["Evaluates", "Evaluated by", "Mengevaluasi", "Dievaluasi oleh"],
  produces: ["Produces", "From", "Menghasilkan", "Berasal dari"],
  targets: ["Targets", "Targeted by", "Menargetkan", "Ditargetkan oleh"],
  "creates IP": ["Creates", "From", "Menghasilkan", "Berasal dari"],
};

type MapData = { nodes: GraphNode[]; edges: GraphEdge[] };
type Selection = { kind: string; search: string; id: string };

function title(node: GraphNode) {
  return ["Project", "Experiment"].includes(node.kind)
    ? node.label + " · " + node.meta : node.meta;
}

export default function ResearchKnowledgeGraphPage() {
  const id = getLang() === "id";
  const [view, setView] = useState<Selection>({ kind: "All", search: "", id: "" });
  const [history, setHistory] = useState<Selection[]>([]);
  const { data, isLoading, isError, refetch } = useQuery<MapData>({
    queryKey: ["knowledge-graph"],
    queryFn: async () => {
      const response = await fetch("/api/graph");
      if (!response.ok) throw new Error("Graph unavailable");
      return response.json();
    },
  });

  const nodes = data?.nodes ?? [];
  const matches = nodes.filter(n => (view.kind === "All" || n.kind === view.kind)
    && title(n).toLowerCase().includes(view.search.trim().toLowerCase()));
  const root = matches.find(n => n.id === view.id) ?? matches[0];
  const lookup = new Map(nodes.map(n => [n.id, n]));
  const branches = (data?.edges ?? []).flatMap(edge => {
    if (!root || (edge.from !== root.id && edge.to !== root.id)) return [];
    const outgoing = edge.from === root.id;
    const node = lookup.get(outgoing ? edge.to : edge.from);
    const verb = verbs[edge.relation]?.[(id ? 2 : 0) + (outgoing ? 0 : 1)] ?? edge.relation;
    return node ? [{ node, verb }] : [];
  });
  function change(next: Selection) {
    setView(next);
    viewport.current?.scrollTo(0, 0);
  }
  const { viewport, zoom, resize } = useMapZoom(!!root && !isError && !isLoading);
  const searchLabel = id ? "Cari kode atau judul" : "Search code or title";
  return (
    <div className="min-w-0 space-y-4">
      <h1 className="text-2xl font-semibold tracking-tight">Research Knowledge Graph</h1>
      <Panel className="min-w-0 overflow-hidden">
        <div className={styles.filters}>
          <select aria-label={id ? "Jenis" : "Type"} value={view.kind}
            onChange={e => change({ kind: e.target.value, search: "", id: "" })}>
            {["All", ...Object.keys(colors)].map(k => <option key={k} value={k}>{k}</option>)}
          </select>
          <input type="search" aria-label={searchLabel} placeholder={searchLabel} value={view.search}
            onChange={e => change({ ...view, search: e.target.value, id: "" })}/>
          {matches.length > 0 && <select className="col-span-full" aria-label={id ? "Pilih fokus" : "Select focus"}
            value={root.id} onChange={e => change({ ...view, id: e.target.value })}>
            {matches.map(n => <option key={n.id} value={n.id}>{title(n)}</option>)}
          </select>}
        </div>
        {isLoading ? <StateBlock state="loading" title="Building knowledge graph" description="Connecting entities from your workspace." />
        : isError ? <StateBlock state="error" title="Graph unavailable" description="Could not compute graph edges." onRetry={() => refetch()} />
        : !root ? <div className="p-5">{id ? "Tidak ada hasil." : "No results."}
          <button className="ml-3 underline" onClick={() => change({ kind:"All", search:"", id:"" })}>{id ? "Tampilkan semua" : "Show all"}</button></div>
        : <>
          <div className={styles.tools}>
            <button disabled={!history.length} onClick={() => {
              change(history[history.length - 1]);
              setHistory(history.slice(0,-1));
              viewport.current?.focus();
            }}>{id ? "← Kembali" : "← Back"}</button>
            <button disabled={zoom <= 50} aria-label={id ? "Perkecil" : "Zoom out"} onClick={() => resize(zoom-25)}>−</button>
            <button title={id ? "Kembali ke 100%" : "Reset zoom"} onClick={() => resize(100)}>{zoom}%</button>
            <button disabled={zoom >= 250} aria-label={id ? "Perbesar" : "Zoom in"} onClick={() => resize(zoom+25)}>+</button>
          </div>
          <div ref={viewport} className={styles.viewport} tabIndex={0} role="region" aria-label={id ? "Peta riset" : "Research map"}>
            <div className={styles.tree} style={{zoom:zoom/100, width:"min(100cqw, 760px)"}}>
              <div className={styles.root} aria-live="polite">
                <div className="flex items-center justify-between gap-2 text-sm">
                  <strong>{root.kind}</strong>
                  <Link href={root.href} className="underline underline-offset-4">{id ? "Buka detail ↗" : "Open record ↗"}</Link>
                </div>
                <h2 className="mt-2 text-base font-semibold">{title(root)}</h2>
                <div className="mt-2 text-sm">{branches.length} {id ? "hubungan langsung" : "direct connections"}</div>
              </div>
              <ul className={styles.list}>
                {branches.map(({node,verb}) => (
                  <li key={node.id}>
                    <button onClick={() => {
                      setHistory([...history, view]);
                      change({ kind:"All", search:"", id:node.id });
                      viewport.current?.focus();
                    }}>
                      <span style={{ "--kind": colors[node.kind] } as React.CSSProperties} className="block text-sm font-semibold">{verb} · {t(node.kind)}</span>
                      {title(node)}
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </>}
      </Panel>
    </div>
  );
}
