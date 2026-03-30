"use client";

import { useEffect, useState, useCallback } from "react";
import type { Property } from "@/lib/types";

const SOURCE_COLORS: Record<string, string> = {
  zoopla: "bg-purple-100 text-purple-800",
  rightmove: "bg-green-100 text-green-800",
  openrent: "bg-blue-100 text-blue-800",
  western_lettings: "bg-amber-100 text-amber-800",
  spareroom: "bg-pink-100 text-pink-800",
  gumtree: "bg-lime-100 text-lime-800",
};

const VOTE_STYLES: Record<string, string> = {
  yes: "bg-green-600 text-white",
  maybe: "bg-yellow-500 text-white",
  no: "bg-red-600 text-white",
};

function sourceLabel(source: string): string {
  return source.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
}

function PropertyCard({
  property,
  onVoted,
}: {
  property: Property;
  onVoted: () => void;
}) {
  const [comment, setComment] = useState(property.partner_comment || "");
  const [saving, setSaving] = useState(false);
  const [currentVote, setCurrentVote] = useState(property.partner_vote);

  async function submitVote(vote: "yes" | "no" | "maybe") {
    setSaving(true);
    const res = await fetch("/api/vote", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: property.id, vote, comment }),
    });
    if (res.ok) {
      setCurrentVote(vote);
      onVoted();
    }
    setSaving(false);
  }

  const badgeColor =
    SOURCE_COLORS[property.source] || "bg-gray-100 text-gray-800";

  return (
    <div className="rounded-lg border border-gray-200 bg-white p-5 shadow-sm">
      <div className="mb-3 flex items-start justify-between gap-2">
        <div>
          <span
            className={`inline-block rounded-full px-2.5 py-0.5 text-xs font-medium ${badgeColor}`}
          >
            {sourceLabel(property.source)}
          </span>
          {currentVote !== "pending" && (
            <span
              className={`ml-2 inline-block rounded-full px-2.5 py-0.5 text-xs font-medium ${VOTE_STYLES[currentVote]}`}
            >
              {currentVote.toUpperCase()}
            </span>
          )}
        </div>
        <span className="text-xs text-gray-400">{property.date_added}</span>
      </div>

      <div className="mb-2">
        <span className="text-2xl font-bold text-gray-900">
          {"\u00A3"}
          {property.price}
        </span>
        <span className="ml-1 text-sm text-gray-500">pcm</span>
      </div>

      <div className="mb-3 flex gap-3 text-sm text-gray-600">
        <span>{property.bedrooms} bed</span>
        <span className="text-gray-300">|</span>
        <span>{property.area}</span>
      </div>

      {property.notes && (
        <p className="mb-3 text-sm text-gray-700">{property.notes}</p>
      )}

      <a
        href={property.url}
        target="_blank"
        rel="noopener noreferrer"
        className="mb-4 block text-sm text-blue-600 hover:underline"
      >
        View listing &rarr;
      </a>

      <div className="mb-3">
        <input
          type="text"
          value={comment}
          onChange={(e) => setComment(e.target.value)}
          placeholder="Quick comment (optional)"
          className="w-full rounded border border-gray-200 px-3 py-1.5 text-sm text-gray-900 placeholder:text-gray-400 focus:border-blue-400 focus:outline-none"
        />
      </div>

      <div className="flex gap-2">
        {(["yes", "maybe", "no"] as const).map((vote) => (
          <button
            key={vote}
            onClick={() => submitVote(vote)}
            disabled={saving}
            className={`flex-1 rounded px-3 py-2 text-sm font-medium transition-colors ${
              currentVote === vote
                ? VOTE_STYLES[vote]
                : "bg-gray-100 text-gray-700 hover:bg-gray-200"
            } disabled:opacity-50`}
          >
            {vote === "yes" ? "Yes" : vote === "maybe" ? "Maybe" : "No"}
          </button>
        ))}
      </div>
    </div>
  );
}

type Filter = "all" | "pending" | "yes" | "maybe" | "no";

export default function ReviewPage() {
  const [properties, setProperties] = useState<Property[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<Filter>("all");

  const fetchProperties = useCallback(async () => {
    const res = await fetch("/api/properties-public");
    if (res.ok) {
      setProperties(await res.json());
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    fetchProperties();
  }, [fetchProperties]);

  const filtered =
    filter === "all"
      ? properties
      : properties.filter((p) => p.partner_vote === filter);

  const counts = {
    all: properties.length,
    pending: properties.filter((p) => p.partner_vote === "pending").length,
    yes: properties.filter((p) => p.partner_vote === "yes").length,
    maybe: properties.filter((p) => p.partner_vote === "maybe").length,
    no: properties.filter((p) => p.partner_vote === "no").length,
  };

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-gray-50">
        <p className="text-gray-500">Loading properties...</p>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50 px-4 py-8">
      <div className="mx-auto max-w-lg">
        <h1 className="mb-2 text-2xl font-bold text-gray-900">
          Glasgow Properties
        </h1>
        <p className="mb-6 text-sm text-gray-500">
          {counts.pending} to review &middot; {counts.yes} yes &middot;{" "}
          {counts.maybe} maybe &middot; {counts.no} no
        </p>

        <div className="mb-6 flex gap-2 overflow-x-auto">
          {(["all", "pending", "yes", "maybe", "no"] as Filter[]).map((f) => (
            <button
              key={f}
              onClick={() => setFilter(f)}
              className={`rounded-full px-3 py-1 text-sm font-medium transition-colors ${
                filter === f
                  ? "bg-gray-900 text-white"
                  : "bg-white text-gray-600 hover:bg-gray-100"
              }`}
            >
              {f.charAt(0).toUpperCase() + f.slice(1)} ({counts[f]})
            </button>
          ))}
        </div>

        <div className="space-y-4">
          {filtered.length === 0 ? (
            <p className="py-8 text-center text-gray-400">
              No properties
              {filter !== "all" ? ` with vote "${filter}"` : ""}.
            </p>
          ) : (
            filtered.map((p) => (
              <PropertyCard key={p.id} property={p} onVoted={fetchProperties} />
            ))
          )}
        </div>
      </div>
    </div>
  );
}
