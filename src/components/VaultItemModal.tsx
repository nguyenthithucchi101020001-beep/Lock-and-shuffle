import { type FormEvent, useEffect, useState } from 'react';
import { X } from 'lucide-react';
import type { VaultCategory, VaultItem, VaultItemDraft } from '../types';
import { validateVaultDraft } from '../utils/vault';

interface VaultItemModalProps {
  isOpen: boolean;
  editingItem: VaultItem | null;
  onClose: () => void;
  onSave: (draft: VaultItemDraft, editingId?: string) => void;
}

export function VaultItemModal({ isOpen, editingItem, onClose, onSave }: VaultItemModalProps) {
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<VaultCategory>('code');
  const [secretValue, setSecretValue] = useState('');
  const [hint, setHint] = useState('');
  const [maskedByDefault, setMaskedByDefault] = useState(true);
  const [errors, setErrors] = useState<{ title?: string; secretValue?: string }>({});

  useEffect(() => {
    if (!isOpen) return;
    if (editingItem) {
      setTitle(editingItem.title);
      setCategory(editingItem.category);
      setSecretValue(editingItem.secretValue);
      setHint(editingItem.hint);
      setMaskedByDefault(editingItem.maskedByDefault);
    } else {
      setTitle('');
      setCategory('code');
      setSecretValue('');
      setHint('');
      setMaskedByDefault(true);
    }
    setErrors({});
  }, [isOpen, editingItem]);

  if (!isOpen) return null;

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    const draft: VaultItemDraft = {
      title,
      category,
      secretValue,
      hint,
      maskedByDefault,
    };
    const result = validateVaultDraft(draft);
    if (!result.valid) {
      setErrors(result.errors);
      return;
    }
    onSave(draft, editingItem?.id);
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/30 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="vault-modal-title"
    >
      <div className="animate-drift-fade-up w-full max-w-md rounded-3xl border border-white/90 bg-white/92 p-6 shadow-2xl backdrop-blur-xl">
        <div className="flex items-center justify-between gap-4">
          <h2 id="vault-modal-title" className="text-lg font-semibold text-slate-900">
            {editingItem ? 'Edit vault item' : 'Add vault item'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="flex h-10 w-10 items-center justify-center rounded-full text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-5 flex flex-col gap-4" noValidate>
          <div>
            <span className="mb-1.5 block text-xs font-medium text-slate-600">Type</span>
            <div className="flex items-center gap-1 rounded-xl bg-slate-100 p-1">
              {(
                [
                  { id: 'code', label: 'Code / Key' },
                  { id: 'note', label: 'Private Note' },
                ] as const
              ).map((option) => (
                <button
                  key={option.id}
                  type="button"
                  onClick={() => setCategory(option.id)}
                  className={`flex-1 rounded-lg px-3 py-2 text-xs font-medium transition-colors ${
                    category === option.id
                      ? 'bg-white text-slate-900 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {option.label}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label htmlFor="vault-item-title" className="mb-1.5 block text-xs font-medium text-slate-700">
              Title
            </label>
            <input
              id="vault-item-title"
              type="text"
              value={title}
              onChange={(e) => {
                setTitle(e.target.value);
                if (errors.title) setErrors((prev) => ({ ...prev, title: undefined }));
              }}
              placeholder="e.g. Bike Locker Code"
              className="h-11 w-full rounded-xl border border-slate-300/80 bg-white px-3.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none"
            />
            {errors.title && (
              <p role="alert" className="mt-1 text-xs font-medium text-red-700">
                {errors.title}
              </p>
            )}
          </div>

          <div>
            <label htmlFor="vault-item-secret" className="mb-1.5 block text-xs font-medium text-slate-700">
              {category === 'code' ? 'Code or password' : 'Note text'}
            </label>
            <textarea
              id="vault-item-secret"
              rows={category === 'note' ? 3 : 2}
              value={secretValue}
              onChange={(e) => {
                setSecretValue(e.target.value);
                if (errors.secretValue) setErrors((prev) => ({ ...prev, secretValue: undefined }));
              }}
              placeholder={category === 'code' ? 'e.g. 9104' : 'Write a short recovery phrase or reminder'}
              className="w-full rounded-xl border border-slate-300/80 bg-white px-3.5 py-2.5 font-mono text-sm text-slate-900 placeholder:font-sans placeholder:text-slate-400 focus:border-blue-600 focus:outline-none"
            />
            {errors.secretValue && (
              <p role="alert" className="mt-1 text-xs font-medium text-red-700">
                {errors.secretValue}
              </p>
            )}
          </div>

          <div>
            <label htmlFor="vault-item-hint" className="mb-1.5 block text-xs font-medium text-slate-700">
              Optional hint
            </label>
            <input
              id="vault-item-hint"
              type="text"
              value={hint}
              onChange={(e) => setHint(e.target.value)}
              placeholder="Where or when you use this"
              className="h-11 w-full rounded-xl border border-slate-300/80 bg-white px-3.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none"
            />
          </div>

          <label className="flex cursor-pointer items-center gap-2.5 text-xs font-medium text-slate-700">
            <input
              type="checkbox"
              checked={maskedByDefault}
              onChange={(e) => setMaskedByDefault(e.target.checked)}
              className="h-4 w-4 rounded border-slate-300 accent-blue-600"
            />
            <span>Hide value until I tap Reveal</span>
          </label>

          <div className="mt-2 flex items-center justify-end gap-2.5">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[40px] rounded-xl px-4 py-2 text-sm font-medium text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="min-h-[40px] rounded-xl bg-blue-600 px-5 py-2 text-sm font-medium text-white transition-colors hover:bg-blue-700"
            >
              {editingItem ? 'Save changes' : 'Save item'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
