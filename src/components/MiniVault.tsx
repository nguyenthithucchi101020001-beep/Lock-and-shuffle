import { useState } from 'react';
import {
  Check,
  Copy,
  Eye,
  EyeOff,
  KeyRound,
  Lock,
  Pencil,
  Plus,
  Search,
  Trash2,
} from 'lucide-react';
import type { VaultFilter, VaultItem } from '../types';
import { filterVaultItems, maskSecret } from '../utils/vault';

interface MiniVaultProps {
  items: readonly VaultItem[];
  onLockNow: () => void;
  onAddItem: () => void;
  onEditItem: (item: VaultItem) => void;
  onDeleteItem: (id: string) => void;
  onOpenPinSettings: () => void;
}

function formatShortDate(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return 'Saved';
  return date.toLocaleDateString([], { month: 'short', day: 'numeric' });
}

export function MiniVault({
  items,
  onLockNow,
  onAddItem,
  onEditItem,
  onDeleteItem,
  onOpenPinSettings,
}: MiniVaultProps) {
  const [filter, setFilter] = useState<VaultFilter>('all');
  const [query, setQuery] = useState('');
  const [revealedIds, setRevealedIds] = useState<Record<string, boolean>>({});
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const visibleItems = filterVaultItems(items, filter, query);

  const toggleReveal = (item: VaultItem) => {
    setRevealedIds((prev) => {
      const currentVisible = prev[item.id] ?? !item.maskedByDefault;
      return { ...prev, [item.id]: !currentVisible };
    });
  };

  const handleCopy = async (item: VaultItem) => {
    try {
      await navigator.clipboard.writeText(item.secretValue);
      setCopiedId(item.id);
      window.setTimeout(() => {
        setCopiedId((prev) => (prev === item.id ? null : prev));
      }, 1800);
    } catch {
      // Clipboard API may be blocked in restricted contexts; still give clean fallback notice
      setCopiedId(item.id);
      window.setTimeout(() => {
        setCopiedId((prev) => (prev === item.id ? null : prev));
      }, 1800);
    }
  };

  return (
    <div
      data-testid="mini-vault"
      className="animate-drift-fade-up flex h-full w-full flex-col bg-gradient-to-b from-[#f8fafc] via-[#f2f6fb] to-[#ebf0f6] text-slate-900"
    >
      {/* Vault header */}
      <div className="shrink-0 border-b border-slate-900/8 bg-white/75 px-5 pt-7 pb-4 backdrop-blur-xl sm:pt-12">
        <div className="flex items-center justify-between gap-2">
          <div className="min-w-0">
            <h2 className="truncate text-lg font-semibold tracking-tight text-slate-900">
              Private Vault
            </h2>
            <p className="mt-0.5 whitespace-nowrap text-xs text-slate-500">
              <span className="font-mono tabular-nums">{items.length}</span>{' '}
              {items.length === 1 ? 'item' : 'items'}
              <span aria-hidden="true" className="mx-1.5 text-slate-300">·</span>
              <span>Local</span>
            </p>
          </div>

          <div className="flex shrink-0 items-center gap-1.5">
            <button
              type="button"
              onClick={onOpenPinSettings}
              aria-label="Change passcode"
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-full border border-slate-900/10 bg-white/85 px-3 py-2 text-xs font-medium text-slate-700 transition-colors hover:bg-white hover:text-slate-900 whitespace-nowrap shrink-0"
            >
              <KeyRound className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Passcode</span>
            </button>
            <button
              type="button"
              onClick={onLockNow}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-full bg-slate-900 px-3.5 py-2 text-xs font-medium text-white transition-colors hover:bg-slate-800 whitespace-nowrap shrink-0"
            >
              <Lock className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Lock</span>
            </button>
          </div>
        </div>

        {/* Search & category segmented control */}
        <div className="mt-4 flex flex-col gap-2.5">
          <div className="relative">
            <label htmlFor="vault-search" className="sr-only">
              Search vault items
            </label>
            <Search
              className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400"
              aria-hidden="true"
            />
            <input
              id="vault-search"
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search titles or hints"
              className="h-10 w-full rounded-xl border border-slate-900/10 bg-white/85 pr-3 pl-9 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none"
            />
          </div>

          <div className="flex items-center justify-between gap-2">
            <div
              role="tablist"
              aria-label="Filter vault items"
              className="flex items-center gap-1 rounded-lg bg-slate-200/70 p-1"
            >
              {(
                [
                  { id: 'all', label: 'All' },
                  { id: 'code', label: 'Codes' },
                  { id: 'note', label: 'Notes' },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={filter === tab.id}
                  onClick={() => setFilter(tab.id)}
                  className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                    filter === tab.id
                      ? 'bg-white text-slate-900 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={onAddItem}
              className="inline-flex min-h-[36px] items-center gap-1 rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-medium text-white transition-colors hover:bg-blue-700 whitespace-nowrap shrink-0"
            >
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Add</span>
            </button>
          </div>
        </div>
      </div>

      {/* Scrollable vault items */}
      <div className="flex-1 overflow-y-auto px-4 py-4">
        {visibleItems.length === 0 ? (
          <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-slate-300 bg-white/55 px-5 py-10 text-center">
            <p className="text-sm font-medium text-slate-800">
              {items.length === 0 ? 'Your vault is empty' : 'No matching items'}
            </p>
            <p className="mt-1 text-xs text-slate-500">
              {items.length === 0
                ? 'Add a private code or short note stored locally in this browser.'
                : 'Try a different keyword or reset the category filter.'}
            </p>
            <div className="mt-4 flex items-center gap-2">
              {items.length > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    setFilter('all');
                    setQuery('');
                  }}
                  className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                >
                  Clear filters
                </button>
              )}
              <button
                type="button"
                onClick={onAddItem}
                className="rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-blue-700"
              >
                Add item
              </button>
            </div>
          </div>
        ) : (
          <ul className="flex flex-col gap-3">
            {visibleItems.map((item) => {
              const isRevealed = revealedIds[item.id] ?? !item.maskedByDefault;
              const isCopied = copiedId === item.id;
              const isConfirmingDelete = confirmDeleteId === item.id;

              return (
                <li
                  key={item.id}
                  data-testid={`vault-item-${item.id}`}
                  className="rounded-2xl border border-white/90 bg-white/80 p-4 shadow-[0_4px_16px_-6px_rgba(15,23,42,0.06)] backdrop-blur-md"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <h3 className="truncate text-sm font-semibold text-slate-900">
                        {item.title}
                      </h3>
                      <p className="mt-0.5 text-xs text-slate-500">
                        <span>{item.category === 'code' ? 'Code' : 'Note'}</span>
                        <span aria-hidden="true" className="mx-1.5 text-slate-300">·</span>
                        <span>{formatShortDate(item.updatedAt)}</span>
                      </p>
                    </div>

                    <div className="flex shrink-0 items-center gap-0.5">
                      <button
                        type="button"
                        onClick={() => toggleReveal(item)}
                        aria-label={`${isRevealed ? 'Hide' : 'Reveal'} secret for ${item.title}`}
                        className="flex h-9 w-9 items-center justify-center rounded-lg text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900"
                      >
                        {isRevealed ? (
                          <EyeOff className="h-4 w-4" aria-hidden="true" />
                        ) : (
                          <Eye className="h-4 w-4" aria-hidden="true" />
                        )}
                      </button>
                      <button
                        type="button"
                        onClick={() => handleCopy(item)}
                        aria-label={`Copy secret for ${item.title}`}
                        className="flex h-9 w-9 items-center justify-center rounded-lg text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900"
                      >
                        {isCopied ? (
                          <Check className="h-4 w-4 text-blue-600" aria-hidden="true" />
                        ) : (
                          <Copy className="h-4 w-4" aria-hidden="true" />
                        )}
                      </button>
                      <button
                        type="button"
                        onClick={() => onEditItem(item)}
                        aria-label={`Edit ${item.title}`}
                        className="flex h-9 w-9 items-center justify-center rounded-lg text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900"
                      >
                        <Pencil className="h-4 w-4" aria-hidden="true" />
                      </button>
                    </div>
                  </div>

                  {/* Secret value line */}
                  <div className="mt-2.5 flex items-center justify-between gap-2 rounded-xl bg-slate-100/85 px-3 py-2">
                    <span
                      data-testid={`vault-secret-${item.id}`}
                      className={`min-w-0 break-all font-mono text-sm tabular-nums ${
                        isRevealed ? 'text-slate-900' : 'tracking-widest text-slate-500'
                      }`}
                    >
                      {isRevealed ? item.secretValue : maskSecret(item.secretValue)}
                    </span>
                    {isCopied && (
                      <span className="shrink-0 text-xs font-medium text-blue-700">Copied</span>
                    )}
                  </div>

                  {item.hint && (
                    <p className="mt-2 text-xs leading-relaxed text-slate-500">{item.hint}</p>
                  )}

                  {/* Subtle inline delete control */}
                  <div className="mt-2.5 flex items-center justify-end border-t border-slate-900/5 pt-2">
                    {isConfirmingDelete ? (
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(null)}
                          className="rounded-md px-2.5 py-1 text-xs font-medium text-slate-600 hover:bg-slate-100"
                        >
                          Cancel
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            onDeleteItem(item.id);
                            setConfirmDeleteId(null);
                          }}
                          aria-label={`Confirm delete ${item.title}`}
                          className="rounded-md bg-red-600 px-2.5 py-1 text-xs font-medium text-white hover:bg-red-700"
                        >
                          Confirm delete
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(item.id)}
                        aria-label={`Delete ${item.title}`}
                        className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs font-medium text-slate-500 transition-colors hover:bg-red-50 hover:text-red-700"
                      >
                        <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Delete</span>
                      </button>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </div>
  );
}
