'use client';

import React, { useEffect, useState } from 'react';
import { Trash2, Plus } from 'lucide-react';
import { ApiResponse, apiFetch } from '@/lib/api';
import { Category } from '@/types';

export default function AdminCategoriesPage() {
  const [categories, setCategories] = useState<Category[]>([]);
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [imageUrl, setImageUrl] = useState('');
  const [isVisible, setIsVisible] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = async () => {
    const res = await apiFetch<ApiResponse<Category[]>>('/categories?includeHidden=true');
    setCategories(res.data);
  };

  useEffect(() => {
    load();
  }, []);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    try {
      await apiFetch('/categories', {
        method: 'POST',
        body: JSON.stringify({
          name,
          description: description || undefined,
          imageUrl: imageUrl || null,
          isVisible,
        }),
      });
      setName('');
      setDescription('');
      setImageUrl('');
      await load();
    } catch (err) {
      setError((err as Error).message);
    }
  };

  const handleToggleVisible = async (cat: Category) => {
    await apiFetch(`/categories/${cat.id}`, {
      method: 'PATCH',
      body: JSON.stringify({ isVisible: !cat.isVisible }),
    });
    await load();
  };

  const handleDelete = async (id: string) => {
    if (!window.confirm('Delete this category?')) return;
    setError(null);
    try {
      await apiFetch(`/categories/${id}`, { method: 'DELETE' });
      await load();
    } catch (err) {
      setError((err as Error).message);
    }
  };

  return (
    <div className="space-y-6">
      <h1 className="font-serif text-3xl font-semibold text-espresso-900">
        Category Management
      </h1>

      {error && (
        <div className="rounded-xl bg-blush-50 px-4 py-3 text-xs text-blush-600">
          {error}
        </div>
      )}

      <form onSubmit={handleCreate} className="card-boutique p-6 space-y-4">
        <h2 className="font-serif text-lg font-semibold text-espresso-900">
          New Category
        </h2>
        <div className="grid gap-4 sm:grid-cols-2">
          <input
            required
            placeholder="Category Name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="input-boutique"
          />
          <input
            placeholder="Image URL (optional)"
            value={imageUrl}
            onChange={(e) => setImageUrl(e.target.value)}
            className="input-boutique"
          />
        </div>
        <textarea
          rows={2}
          placeholder="Description"
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          className="input-boutique"
        />
        <div className="flex items-center justify-between">
          <label className="flex items-center gap-2 text-xs text-espresso-700">
            <input
              type="checkbox"
              checked={isVisible}
              onChange={(e) => setIsVisible(e.target.checked)}
            />
            Visible on storefront
          </label>
          <button type="submit" className="btn-primary text-xs">
            <Plus className="h-4 w-4" />
            Create Category
          </button>
        </div>
      </form>

      <div className="card-boutique overflow-hidden">
        <table className="w-full text-left text-xs">
          <thead className="bg-ivory-50 text-espresso-500 uppercase">
            <tr>
              <th className="px-4 py-3">Name</th>
              <th className="px-4 py-3">Products</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#EFE5E0]">
            {categories.map((cat) => (
              <tr key={cat.id}>
                <td className="px-4 py-3 font-medium text-espresso-900">{cat.name}</td>
                <td className="px-4 py-3">{cat._count?.products ?? 0}</td>
                <td className="px-4 py-3">
                  <button
                    type="button"
                    onClick={() => handleToggleVisible(cat)}
                    className={`rounded-full px-2.5 py-0.5 text-[11px] font-medium ${
                      cat.isVisible
                        ? 'bg-emerald-50 text-emerald-700'
                        : 'bg-ivory-200 text-espresso-500'
                    }`}
                  >
                    {cat.isVisible ? 'Visible' : 'Hidden'}
                  </button>
                </td>
                <td className="px-4 py-3 text-right">
                  <button
                    type="button"
                    onClick={() => handleDelete(cat.id)}
                    className="text-espresso-500 hover:text-blush-600"
                    aria-label="Delete category"
                  >
                    <Trash2 className="h-4 w-4 inline" />
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
