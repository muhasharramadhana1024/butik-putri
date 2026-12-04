'use client';

import React, { useEffect, useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { ApiResponse, PaginatedResponse, apiFetch } from '@/lib/api';
import { Category, Product } from '@/types';
import { formatIDR } from '@/lib/format';

export default function AdminProductsPage() {
  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [showCreate, setShowCreate] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [form, setForm] = useState({
    categoryId: '',
    name: '',
    skuPrefix: '',
    description: '',
    regularPrice: '',
    discountPrice: '',
    isFeatured: false,
    isVisible: true,
    imageUrl: '',
    size: 'M',
    color: 'Dusty Rose',
    sku: '',
    stock: '10',
  });

  const load = async () => {
    const [pRes, cRes] = await Promise.all([
      apiFetch<PaginatedResponse<Product>>('/products?includeHidden=true&limit=50'),
      apiFetch<ApiResponse<Category[]>>('/categories?includeHidden=true'),
    ]);
    setProducts(pRes.data);
    setCategories(cRes.data);
    if (cRes.data[0] && !form.categoryId) {
      setForm((f) => ({ ...f, categoryId: cRes.data[0].id }));
    }
  };

  useEffect(() => {
    load();
  }, []);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    try {
      await apiFetch('/products', {
        method: 'POST',
        body: JSON.stringify({
          categoryId: form.categoryId,
          name: form.name,
          skuPrefix: form.skuPrefix || null,
          description: form.description,
          regularPrice: Number(form.regularPrice),
          discountPrice: form.discountPrice ? Number(form.discountPrice) : null,
          isFeatured: form.isFeatured,
          isVisible: form.isVisible,
          isNewArrival: true,
          images: form.imageUrl
            ? [{ imageUrl: form.imageUrl, isPrimary: true, sortOrder: 0 }]
            : [],
          variants: [
            {
              size: form.size,
              color: form.color,
              sku: form.sku,
              stock: Number(form.stock),
              lowStockThreshold: 5,
              isActive: true,
            },
          ],
        }),
      });
      setShowCreate(false);
      await load();
    } catch (err) {
      setError((err as Error).message);
    }
  };

  const handleToggleVisible = async (product: Product) => {
    await apiFetch(`/products/${product.id}`, {
      method: 'PATCH',
      body: JSON.stringify({ isVisible: !product.isVisible }),
    });
    await load();
  };

  const handleArchive = async (id: string) => {
    if (!window.confirm('Archive this product?')) return;
    await apiFetch(`/products/${id}`, { method: 'DELETE' });
    await load();
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="font-serif text-3xl font-semibold text-espresso-900">
          Products
        </h1>
        <button
          type="button"
          onClick={() => setShowCreate((s) => !s)}
          className="btn-primary px-4 py-2 text-xs"
        >
          <Plus className="h-4 w-4" />
          Add Product
        </button>
      </div>

      {error && (
        <div className="rounded-xl bg-blush-50 px-4 py-3 text-xs text-blush-600">
          {error}
        </div>
      )}

      {showCreate && (
        <form onSubmit={handleCreate} className="card-boutique p-6 space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <input
              required
              placeholder="Product Name"
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              className="input-boutique"
            />
            <select
              required
              value={form.categoryId}
              onChange={(e) => setForm({ ...form, categoryId: e.target.value })}
              className="input-boutique"
            >
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
            <input
              required
              type="number"
              placeholder="Regular Price (IDR)"
              value={form.regularPrice}
              onChange={(e) => setForm({ ...form, regularPrice: e.target.value })}
              className="input-boutique"
            />
            <input
              type="number"
              placeholder="Discount Price (optional)"
              value={form.discountPrice}
              onChange={(e) => setForm({ ...form, discountPrice: e.target.value })}
              className="input-boutique"
            />
            <input
              placeholder="Primary Image URL"
              value={form.imageUrl}
              onChange={(e) => setForm({ ...form, imageUrl: e.target.value })}
              className="input-boutique sm:col-span-2"
            />
          </div>
          <textarea
            required
            minLength={10}
            rows={3}
            placeholder="Product description..."
            value={form.description}
            onChange={(e) => setForm({ ...form, description: e.target.value })}
            className="input-boutique"
          />
          <div className="grid gap-3 sm:grid-cols-4">
            <input
              required
              placeholder="Initial Size (e.g. M)"
              value={form.size}
              onChange={(e) => setForm({ ...form, size: e.target.value })}
              className="input-boutique"
            />
            <input
              required
              placeholder="Color"
              value={form.color}
              onChange={(e) => setForm({ ...form, color: e.target.value })}
              className="input-boutique"
            />
            <input
              required
              placeholder="Variant SKU"
              value={form.sku}
              onChange={(e) => setForm({ ...form, sku: e.target.value })}
              className="input-boutique"
            />
            <input
              required
              type="number"
              placeholder="Stock"
              value={form.stock}
              onChange={(e) => setForm({ ...form, stock: e.target.value })}
              className="input-boutique"
            />
          </div>
          <div className="flex items-center justify-between">
            <label className="flex items-center gap-2 text-xs text-espresso-700">
              <input
                type="checkbox"
                checked={form.isFeatured}
                onChange={(e) => setForm({ ...form, isFeatured: e.target.checked })}
              />
              Mark as Featured
            </label>
            <button type="submit" className="btn-primary text-xs">
              Save Product
            </button>
          </div>
        </form>
      )}

      <div className="card-boutique overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead className="bg-ivory-50 text-espresso-500 uppercase">
            <tr>
              <th className="px-4 py-3">Product</th>
              <th className="px-4 py-3">Category</th>
              <th className="px-4 py-3">Price</th>
              <th className="px-4 py-3">Avail Stock</th>
              <th className="px-4 py-3">Visibility</th>
              <th className="px-4 py-3 text-right">Archive</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#EFE5E0]">
            {products.map((p) => (
              <tr key={p.id}>
                <td className="px-4 py-3 font-medium text-espresso-900">{p.name}</td>
                <td className="px-4 py-3 text-espresso-500">{p.category?.name}</td>
                <td className="px-4 py-3">
                  {formatIDR(p.discountPrice ?? p.regularPrice)}
                </td>
                <td className="px-4 py-3">{p.availableStock ?? 0}</td>
                <td className="px-4 py-3">
                  <button
                    type="button"
                    onClick={() => handleToggleVisible(p)}
                    className={`rounded-full px-2.5 py-0.5 text-[11px] font-medium ${
                      p.isVisible
                        ? 'bg-emerald-50 text-emerald-700'
                        : 'bg-ivory-200 text-espresso-500'
                    }`}
                  >
                    {p.isVisible ? 'Visible' : 'Hidden'}
                  </button>
                </td>
                <td className="px-4 py-3 text-right">
                  <button
                    type="button"
                    onClick={() => handleArchive(p.id)}
                    className="text-espresso-500 hover:text-blush-600"
                    aria-label="Archive product"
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
