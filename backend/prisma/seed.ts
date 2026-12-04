import bcrypt from 'bcryptjs';
import {
  DiscountType,
  InventoryMovementType,
  PrismaClient,
  UserRole,
  UserStatus,
} from '@prisma/client';
import dotenv from 'dotenv';

dotenv.config();

const prisma = new PrismaClient();

async function main() {
  const adminEmail = (process.env.ADMIN_EMAIL || 'admin@butikputri.com').toLowerCase();
  const adminPassword = process.env.ADMIN_PASSWORD || 'ButikPutriAdmin2026!';
  const adminGoogleId = process.env.ADMIN_GOOGLE_ID?.trim() || null;
  const adminName = process.env.ADMIN_NAME || 'Putri Administrator';
  const passwordHash = await bcrypt.hash(adminPassword, 12);

  const admin = await prisma.user.upsert({
    where: { email: adminEmail },
    update: {
      role: UserRole.ADMIN,
      status: UserStatus.ACTIVE,
      emailVerified: true,
      passwordHash,
      ...(adminGoogleId ? { googleId: adminGoogleId } : {}),
    },
    create: {
      email: adminEmail,
      passwordHash,
      googleId: adminGoogleId,
      role: UserRole.ADMIN,
      status: UserStatus.ACTIVE,
      emailVerified: true,
      profile: {
        create: {
          fullName: adminName,
          phone: process.env.DEFAULT_WHATSAPP_NUMBER || '6281234567890',
        },
      },
    },
  });

  console.log(`Seeded administrator account: ${admin.email}`);

  const existingSetting = await prisma.storeSetting.findFirst();
  if (!existingSetting) {
    await prisma.storeSetting.create({
      data: {
        storeName: 'BUTIK PUTRI',
        contactEmail: 'hello@butikputri.com',
        contactPhone: '+62 812-3456-7890',
        whatsappNumber: process.env.DEFAULT_WHATSAPP_NUMBER || '6281234567890',
        instagramUrl: 'https://instagram.com/butikputri.id',
        storeAddress: 'Jl. Kemang Raya No. 48, Jakarta Selatan, Indonesia',
        defaultReservationHours: Number(process.env.DEFAULT_RESERVATION_HOURS || 24),
        paymentGatewayEnabled: false,
      },
    });
  }

  const categoriesData = [
    {
      name: 'Signature Dresses',
      slug: 'signature-dresses',
      description: 'Graceful silhouettes crafted for effortless daytime and evening elegance.',
      imageUrl: 'https://images.unsplash.com/photo-1595777457583-95e059d581b8?auto=format&fit=crop&w=900&q=80',
      sortOrder: 1,
    },
    {
      name: 'Blouses & Tops',
      slug: 'blouses-tops',
      description: 'Soft breathable tailoring in silk-touch cotton, linen, and satin.',
      imageUrl: 'https://images.unsplash.com/photo-1551163943-3f6a855d1153?auto=format&fit=crop&w=900&q=80',
      sortOrder: 2,
    },
    {
      name: 'Outerwear & Blazers',
      slug: 'outerwear-blazers',
      description: 'Refined layering pieces with feminine structure.',
      imageUrl: 'https://images.unsplash.com/photo-1591047139829-d91aecb6caea?auto=format&fit=crop&w=900&q=80',
      sortOrder: 3,
    },
    {
      name: 'Skirts & Trousers',
      slug: 'skirts-trousers',
      description: 'Fluid high-waisted trousers and pleated midi skirts.',
      imageUrl: 'https://images.unsplash.com/photo-1583496661160-fb5886a0aaaa?auto=format&fit=crop&w=900&q=80',
      sortOrder: 4,
    },
  ];

  const categories: Record<string, string> = {};
  for (const cat of categoriesData) {
    const c = await prisma.category.upsert({
      where: { slug: cat.slug },
      update: {
        name: cat.name,
        description: cat.description,
        imageUrl: cat.imageUrl,
        sortOrder: cat.sortOrder,
      },
      create: cat,
    });
    categories[cat.slug] = c.id;
  }

  const productsData = [
    {
      slug: 'amelia-silk-midi-dress',
      categorySlug: 'signature-dresses',
      name: 'Amelia Silk Midi Dress',
      skuPrefix: 'BP-AMD',
      description:
        'A luminous midi dress cut from soft satin-finish crepe with a gentle waist tie and flutter sleeves. Designed for garden soirées, bridal brunches, and refined everyday wear.',
      regularPrice: 685000,
      discountPrice: 595000,
      isFeatured: true,
      isNewArrival: true,
      soldCount: 42,
      images: [
        'https://images.unsplash.com/photo-1595777457583-95e059d581b8?auto=format&fit=crop&w=1000&q=80',
        'https://images.unsplash.com/photo-1572804013309-59a88b7e92f1?auto=format&fit=crop&w=1000&q=80',
      ],
      variants: [
        { size: 'S', color: 'Dusty Rose', colorHex: '#D98A9C', sku: 'BP-AMD-S-DRS', stock: 10 },
        { size: 'M', color: 'Dusty Rose', colorHex: '#D98A9C', sku: 'BP-AMD-M-DRS', stock: 8 },
        { size: 'L', color: 'Dusty Rose', colorHex: '#D98A9C', sku: 'BP-AMD-L-DRS', stock: 6 },
        { size: 'S', color: 'Ivory Cream', colorHex: '#F3ECE4', sku: 'BP-AMD-S-IVR', stock: 7 },
        { size: 'M', color: 'Ivory Cream', colorHex: '#F3ECE4', sku: 'BP-AMD-M-IVR', stock: 9 },
      ],
    },
    {
      slug: 'clara-linen-wrap-blouse',
      categorySlug: 'blouses-tops',
      name: 'Clara Linen Wrap Blouse',
      skuPrefix: 'BP-CLB',
      description:
        'Breathable European-blend linen blouse featuring a delicate wrap silhouette, pearlized buttons, and soft bishop cuffs.',
      regularPrice: 389000,
      discountPrice: null,
      isFeatured: true,
      isNewArrival: true,
      soldCount: 58,
      images: [
        'https://images.unsplash.com/photo-1551163943-3f6a855d1153?auto=format&fit=crop&w=1000&q=80',
      ],
      variants: [
        { size: 'S', color: 'Warm Ivory', colorHex: '#F5EFE8', sku: 'BP-CLB-S-IVR', stock: 12 },
        { size: 'M', color: 'Warm Ivory', colorHex: '#F5EFE8', sku: 'BP-CLB-M-IVR', stock: 14 },
        { size: 'L', color: 'Champagne', colorHex: '#DEC9B2', sku: 'BP-CLB-L-CHM', stock: 8 },
      ],
    },
    {
      slug: 'serena-tailored-tweed-blazer',
      categorySlug: 'outerwear-blazers',
      name: 'Serena Tailored Tweed Blazer',
      skuPrefix: 'BP-STB',
      description:
        'Structured yet weightless tweed blazer finished with champagne-gold buttons and a silky full lining.',
      regularPrice: 890000,
      discountPrice: 790000,
      isFeatured: true,
      isNewArrival: false,
      soldCount: 31,
      images: [
        'https://images.unsplash.com/photo-1591047139829-d91aecb6caea?auto=format&fit=crop&w=1000&q=80',
      ],
      variants: [
        { size: 'S', color: 'Blush Pink', colorHex: '#E8B8C2', sku: 'BP-STB-S-BLS', stock: 5 },
        { size: 'M', color: 'Blush Pink', colorHex: '#E8B8C2', sku: 'BP-STB-M-BLS', stock: 6 },
        { size: 'M', color: 'Espresso', colorHex: '#4A3B35', sku: 'BP-STB-M-ESP', stock: 7 },
      ],
    },
    {
      slug: 'nadia-pleated-chiffon-skirt',
      categorySlug: 'skirts-trousers',
      name: 'Nadia Pleated Chiffon Skirt',
      skuPrefix: 'BP-NPS',
      description:
        'Sunburst-pleated chiffon midi skirt with an elasticated comfort waistband and opaque satin lining.',
      regularPrice: 445000,
      discountPrice: null,
      isFeatured: false,
      isNewArrival: true,
      soldCount: 27,
      images: [
        'https://images.unsplash.com/photo-1583496661160-fb5886a0aaaa?auto=format&fit=crop&w=1000&q=80',
      ],
      variants: [
        { size: 'All Size', color: 'Champagne Taupe', colorHex: '#CBB8A9', sku: 'BP-NPS-ALL-CHP', stock: 15 },
        { size: 'All Size', color: 'Charcoal Noir', colorHex: '#2E2522', sku: 'BP-NPS-ALL-BLK', stock: 11 },
      ],
    },
  ];

  for (const prod of productsData) {
    const existing = await prisma.product.findUnique({ where: { slug: prod.slug } });
    if (existing) continue;

    const created = await prisma.product.create({
      data: {
        categoryId: categories[prod.categorySlug],
        name: prod.name,
        slug: prod.slug,
        skuPrefix: prod.skuPrefix,
        description: prod.description,
        regularPrice: prod.regularPrice,
        discountPrice: prod.discountPrice,
        isFeatured: prod.isFeatured,
        isNewArrival: prod.isNewArrival,
        isVisible: true,
        soldCount: prod.soldCount,
        images: {
          create: prod.images.map((url, idx) => ({
            imageUrl: url,
            altText: prod.name,
            isPrimary: idx === 0,
            sortOrder: idx,
          })),
        },
        variants: {
          create: prod.variants.map((v) => ({
            size: v.size,
            color: v.color,
            colorHex: v.colorHex,
            sku: v.sku,
            stock: v.stock,
            reservedStock: 0,
            lowStockThreshold: 5,
            isActive: true,
          })),
        },
      },
      include: { variants: true },
    });

    for (const v of created.variants) {
      await prisma.inventoryMovement.create({
        data: {
          variantId: v.id,
          actorId: admin.id,
          type: InventoryMovementType.INITIAL_STOCK,
          quantityChange: v.stock,
          previousStock: 0,
          newStock: v.stock,
          previousReserved: 0,
          newReserved: 0,
          notes: 'Initial boutique catalog seed',
        },
      });
    }
  }

  await prisma.voucher.upsert({
    where: { code: 'PUTRIWELCOME' },
    update: {},
    create: {
      code: 'PUTRIWELCOME',
      description: 'Welcome privilege: 10% off your boutique order (max Rp 100.000)',
      discountType: DiscountType.PERCENTAGE,
      discountValue: 10,
      minPurchase: 250000,
      maxDiscount: 100000,
      startDate: new Date(Date.now() - 24 * 60 * 60 * 1000),
      endDate: new Date(Date.now() + 365 * 24 * 60 * 60 * 1000),
      usageLimit: 500,
      perCustomerLimit: 1,
      isActive: true,
    },
  });

  console.log('Seeded BUTIK PUTRI categories, products, variants, and welcome voucher.');
}

main()
  .catch((err) => {
    console.error('Seed failed:', err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
