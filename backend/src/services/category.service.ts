import { prisma } from '../config/database.js';
import { ConflictError, NotFoundError } from '../utils/errors.js';
import { slugify } from '../utils/slug.js';
import { recordAuditLog } from '../utils/audit.js';

export async function listCategories(includeHidden = false) {
  return prisma.category.findMany({
    where: {
      deletedAt: null,
      ...(includeHidden ? {} : { isVisible: true }),
    },
    orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }],
    include: {
      _count: {
        select: {
          products: {
            where: { deletedAt: null, isVisible: true },
          },
        },
      },
    },
  });
}

export async function createCategory(
  adminId: string,
  input: {
    name: string;
    description?: string;
    imageUrl?: string | null;
    imagePublicId?: string | null;
    isVisible?: boolean;
    sortOrder?: number;
  },
  ipAddress?: string
) {
  const baseSlug = slugify(input.name);
  const existing = await prisma.category.findUnique({ where: { slug: baseSlug } });
  const slug = existing ? `${baseSlug}-${Date.now().toString(36)}` : baseSlug;

  const category = await prisma.category.create({
    data: {
      name: input.name,
      slug,
      description: input.description,
      imageUrl: input.imageUrl ?? null,
      imagePublicId: input.imagePublicId ?? null,
      isVisible: input.isVisible ?? true,
      sortOrder: input.sortOrder ?? 0,
    },
  });

  await recordAuditLog({
    adminId,
    action: 'CREATE_CATEGORY',
    entityType: 'Category',
    entityId: category.id,
    details: { name: category.name, slug: category.slug },
    ipAddress,
  });

  return category;
}

export async function updateCategory(
  adminId: string,
  categoryId: string,
  input: Partial<{
    name: string;
    description: string;
    imageUrl: string | null;
    imagePublicId: string | null;
    isVisible: boolean;
    sortOrder: number;
  }>,
  ipAddress?: string
) {
  const existing = await prisma.category.findFirst({
    where: { id: categoryId, deletedAt: null },
  });
  if (!existing) {
    throw new NotFoundError('Category not found');
  }

  let slug = existing.slug;
  if (input.name && input.name !== existing.name) {
    const candidate = slugify(input.name);
    const conflict = await prisma.category.findFirst({
      where: { slug: candidate, id: { not: categoryId } },
    });
    slug = conflict ? `${candidate}-${Date.now().toString(36)}` : candidate;
  }

  const updated = await prisma.category.update({
    where: { id: categoryId },
    data: {
      ...input,
      slug,
    },
  });

  await recordAuditLog({
    adminId,
    action: 'UPDATE_CATEGORY',
    entityType: 'Category',
    entityId: categoryId,
    details: input,
    ipAddress,
  });

  return updated;
}

export async function deleteCategory(
  adminId: string,
  categoryId: string,
  ipAddress?: string
) {
  const existing = await prisma.category.findFirst({
    where: { id: categoryId, deletedAt: null },
    include: {
      _count: {
        select: { products: { where: { deletedAt: null } } },
      },
    },
  });

  if (!existing) {
    throw new NotFoundError('Category not found');
  }

  if (existing._count.products > 0) {
    throw new ConflictError(
      'Cannot delete category with active products. Reassign or archive products first.'
    );
  }

  await prisma.category.update({
    where: { id: categoryId },
    data: { deletedAt: new Date(), isVisible: false },
  });

  await recordAuditLog({
    adminId,
    action: 'DELETE_CATEGORY',
    entityType: 'Category',
    entityId: categoryId,
    details: { name: existing.name },
    ipAddress,
  });
}
