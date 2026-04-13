import { useState } from "react";
import { useSearch } from "../../hooks/useSearch";
import { formatTime } from "../../lib/format";

interface Props {
  roomId: string;
  onClose: () => void;
}

export function SearchPanel({ roomId, onClose }: Props) {
  const { results, total, loading, error, search, clear } = useSearch(roomId);
  const [query, setQuery] = useState("");
  const [userFilter, setUserFilter] = useState("");

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    void search(query, userFilter || undefined);
  };

  return (
    <div className="search-panel">
      <div className="search-header">
        <h3>Search Messages</h3>
        <button className="link" onClick={() => { clear(); onClose(); }}>&#x2715;</button>
      </div>
      <form className="search-form" onSubmit={submit}>
        <input
          autoFocus
          type="text"
          placeholder="Search keyword\u2026"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
        <input
          type="text"
          placeholder="Filter by user (optional)"
          value={userFilter}
          onChange={(e) => setUserFilter(e.target.value)}
        />
        <button type="submit" disabled={loading || !query.trim()}>
          {loading ? "\u2026" : "Search"}
        </button>
      </form>
      {error && <div className="form-error">{error}</div>}
      {results.length > 0 && (
        <div className="search-results">
          <div className="search-count">{total} result{total !== 1 ? "s" : ""}</div>
          {results.map((m) => (
            <div key={m._id} className="search-result-item">
              <div className="search-result-meta">
                <span className="author">{m.username}</span>
                <span className="time">{formatTime(m.createdAt)}</span>
              </div>
              <div className="search-result-body">{m.body}</div>
            </div>
          ))}
        </div>
      )}
      {!loading && results.length === 0 && query && (
        <div className="muted center" style={{padding: '20px'}}>No results found.</div>
      )}
    </div>
  );
}
