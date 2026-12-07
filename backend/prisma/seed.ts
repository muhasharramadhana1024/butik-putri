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

  // Hide legacy non-modest / skirt seed categories & products if present
  await prisma.category.updateMany({
    where: { slug: { in: ['skirts-trousers', 'signature-dresses'] } },
    data: { isVisible: false, deletedAt: new Date() },
  });
  await prisma.product.updateMany({
    where: { slug: { in: ['amelia-silk-midi-dress', 'nadia-pleated-chiffon-skirt'] } },
    data: { isVisible: false, deletedAt: new Date() },
  });

  const categoriesData = [
    {
      name: 'Kemeja Wanita',
      slug: 'kemeja-wanita',
      description: 'Kemeja wanita lengan panjang berkerah rapi, berpotongan longgar, dan nyaman dipakai seharian.',
      imageUrl: '/images/products/nadira-poplin-shirt.jpg',
      sortOrder: 1,
    },
    {
      name: 'Tunik & Blus Sopan',
      slug: 'blouses-tops',
      description: 'Tunik panjang dan blus tertutup dengan bahan katun, linen, serta satin lembut yang adem.',
      imageUrl: '/images/products/khadijah-pleated-blouse.jpg',
      sortOrder: 2,
    },
    {
      name: 'Gamis & Maxi Dress',
      slug: 'gamis-maxi-dress',
      description: 'Gamis dan maxi dress lengan panjang yang anggun, tertutup, dan tidak menerawang.',
      imageUrl: '/images/products/aisyah-kaftan-dress.jpg',
      sortOrder: 3,
    },
    {
      name: 'Outer & Blazer Panjang',
      slug: 'outerwear-blazers',
      description: 'Blazer dan kardigan panjang sopan untuk melengkapi gaya kerja maupun acara resmi.',
      imageUrl: '/images/products/serena-tweed-blazer.jpg',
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
        isVisible: true,
        deletedAt: null,
      },
      create: cat,
    });
    categories[cat.slug] = c.id;
  }

  const productsData = [
    {
      slug: 'nadira-poplin-button-shirt',
      categorySlug: 'kemeja-wanita',
      name: 'Nadira Classic Poplin Shirt',
      skuPrefix: 'BP-NPS',
      description:
        'Kemeja wanita lengan panjang berbahan katun poplin premium yang lembut, tidak menerawang, berkerah klasik, dan berpotongan longgar menutup pinggul dengan rapi.',
      regularPrice: 369000,
      discountPrice: 329000,
      isFeatured: true,
      isNewArrival: true,
      soldCount: 47,
      images: [
        '/images/products/nadira-poplin-shirt.jpg',
      ],
      variants: [
        { size: 'S', color: 'Crisp Ivory', colorHex: '#F7F3EE', sku: 'BP-NPS-S-IVR', stock: 12 },
        { size: 'M', color: 'Crisp Ivory', colorHex: '#F7F3EE', sku: 'BP-NPS-M-IVR', stock: 15 },
        { size: 'L', color: 'Soft Blush', colorHex: '#E8B8C2', sku: 'BP-NPS-L-BLS', stock: 10 },
        { size: 'XL', color: 'Soft Blush', colorHex: '#E8B8C2', sku: 'BP-NPS-XL-BLS', stock: 8 },
      ],
    },
    {
      slug: 'clara-linen-wrap-blouse',
      categorySlug: 'kemeja-wanita',
      name: 'Clara Linen Long-Sleeve Shirt',
      skuPrefix: 'BP-CLB',
      description:
        'Kemeja linen wanita lengan panjang bernapas dengan kancing mutiara penuh, kerah tertutup rapi, dan manset berkancing yang ramah wudhu.',
      regularPrice: 389000,
      discountPrice: null,
      isFeatured: true,
      isNewArrival: true,
      soldCount: 58,
      images: [
        '/images/products/clara-linen-shirt.jpg',
      ],
      variants: [
        { size: 'S', color: 'Warm Ivory', colorHex: '#F5EFE8', sku: 'BP-CLB-S-IVR', stock: 12 },
        { size: 'M', color: 'Warm Ivory', colorHex: '#F5EFE8', sku: 'BP-CLB-M-IVR', stock: 14 },
        { size: 'L', color: 'Champagne', colorHex: '#DEC9B2', sku: 'BP-CLB-L-CHM', stock: 8 },
      ],
    },
    {
      slug: 'zahra-modest-satin-tunic',
      categorySlug: 'blouses-tops',
      name: 'Zahra Modest Satin Tunic',
      skuPrefix: 'BP-ZST',
      description:
        'Tunik satin lengan panjang berpotongan longgar dan sopan dengan kerah mandarin tertutup, kancing tersembunyi, serta panjang menutup pinggul.',
      regularPrice: 425000,
      discountPrice: null,
      isFeatured: true,
      isNewArrival: true,
      soldCount: 19,
      images: [
        '/images/products/zahra-satin-tunic.jpg',
      ],
      variants: [
        { size: 'S', color: 'Pearl Ivory', colorHex: '#F5EFE8', sku: 'BP-ZST-S-IVR', stock: 10 },
        { size: 'M', color: 'Pearl Ivory', colorHex: '#F5EFE8', sku: 'BP-ZST-M-IVR', stock: 12 },
        { size: 'L', color: 'Dusty Rose', colorHex: '#D98A9C', sku: 'BP-ZST-L-DRS', stock: 9 },
        { size: 'XL', color: 'Dusty Rose', colorHex: '#D98A9C', sku: 'BP-ZST-XL-DRS', stock: 7 },
      ],
    },
    {
      slug: 'khadijah-pleated-long-blouse',
      categorySlug: 'blouses-tops',
      name: 'Khadijah Pleated Long Blouse',
      skuPrefix: 'BP-KPB',
      description:
        'Blus wanita tertutup dengan detail lipit vertikal halus, kerah tinggi yang sopan, dan lengan panjang berkancing yang nyaman untuk ke kantor.',
      regularPrice: 395000,
      discountPrice: null,
      isFeatured: false,
      isNewArrival: true,
      soldCount: 24,
      images: [
        '/images/products/khadijah-pleated-blouse.jpg',
      ],
      variants: [
        { size: 'S', color: 'Soft Mauve', colorHex: '#C79FA8', sku: 'BP-KPB-S-MUV', stock: 11 },
        { size: 'M', color: 'Soft Mauve', colorHex: '#C79FA8', sku: 'BP-KPB-M-MUV', stock: 13 },
        { size: 'L', color: 'Warm Taupe', colorHex: '#B6A297', sku: 'BP-KPB-L-TPE', stock: 9 },
      ],
    },
    {
      slug: 'safiya-embroidered-kurung-top',
      categorySlug: 'blouses-tops',
      name: 'Safiya Embroidered Kurung Top',
      skuPrefix: 'BP-SKT',
      description:
        'Atasan kurung modern lengan panjang dengan bordir floral senada di bagian ujung lengan dan bawah baju, dilengkapi furing penuh agar tetap sopan.',
      regularPrice: 475000,
      discountPrice: null,
      isFeatured: true,
      isNewArrival: true,
      soldCount: 16,
      images: [
        '/images/products/safiya-kurung-top.jpg',
      ],
      variants: [
        { size: 'S', color: 'Ivory Lace', colorHex: '#F7F3EE', sku: 'BP-SKT-S-IVR', stock: 8 },
        { size: 'M', color: 'Ivory Lace', colorHex: '#F7F3EE', sku: 'BP-SKT-M-IVR', stock: 10 },
        { size: 'L', color: 'Rosewood', colorHex: '#B86E7D', sku: 'BP-SKT-L-RSW', stock: 6 },
      ],
    },
    {
      slug: 'aisyah-flowing-kaftan-maxi-dress',
      categorySlug: 'gamis-maxi-dress',
      name: 'Aisyah Flowing Kaftan Maxi Dress',
      skuPrefix: 'BP-AKM',
      description:
        'Gamis kaftan panjang dengan lengan lebar yang sopan, kerah bulat tertutup, serta aksen list champagne lembut untuk acara resmi maupun hari raya.',
      regularPrice: 745000,
      discountPrice: 665000,
      isFeatured: true,
      isNewArrival: true,
      soldCount: 34,
      images: [
        '/images/products/aisyah-kaftan-dress.jpg',
      ],
      variants: [
        { size: 'S', color: 'Champagne Cream', colorHex: '#EFE4D6', sku: 'BP-AKM-S-CHM', stock: 8 },
        { size: 'M', color: 'Champagne Cream', colorHex: '#EFE4D6', sku: 'BP-AKM-M-CHM', stock: 10 },
        { size: 'L', color: 'Sage Olive', colorHex: '#9BA892', sku: 'BP-AKM-L-SAG', stock: 8 },
        { size: 'XL', color: 'Sage Olive', colorHex: '#9BA892', sku: 'BP-AKM-XL-SAG', stock: 6 },
      ],
    },
    {
      slug: 'serena-tailored-tweed-blazer',
      categorySlug: 'outerwear-blazers',
      name: 'Serena Tailored Tweed Blazer',
      skuPrefix: 'BP-STB',
      description:
        'Blazer tweed lengan panjang dengan kancing emas champagne dan furing sutra penuh, ideal dipadukan dengan kemeja maupun tunik kerja.',
      regularPrice: 890000,
      discountPrice: 790000,
      isFeatured: true,
      isNewArrival: false,
      soldCount: 31,
      images: [
        '/images/products/serena-tweed-blazer.jpg',
      ],
      variants: [
        { size: 'S', color: 'Blush Pink', colorHex: '#E8B8C2', sku: 'BP-STB-S-BLS', stock: 5 },
        { size: 'M', color: 'Blush Pink', colorHex: '#E8B8C2', sku: 'BP-STB-M-BLS', stock: 6 },
        { size: 'M', color: 'Espresso', colorHex: '#4A3B35', sku: 'BP-STB-M-ESP', stock: 7 },
      ],
    },
    {
      slug: 'hana-longline-linen-cardigan',
      categorySlug: 'outerwear-blazers',
      name: 'Hana Longline Linen Cardigan',
      skuPrefix: 'BP-HLC',
      description:
        'Outer kardigan panjang selutut berbahan linen alami yang ringan dan jatuh rapi untuk melapisi kemeja atau blus sehari-hari.',
      regularPrice: 520000,
      discountPrice: 465000,
      isFeatured: false,
      isNewArrival: true,
      soldCount: 22,
      images: [
        '/images/products/hana-linen-cardigan.jpg',
      ],
      variants: [
        { size: 'S', color: 'Oat Cream', colorHex: '#EAE0D5', sku: 'BP-HLC-S-OAT', stock: 9 },
        { size: 'M', color: 'Oat Cream', colorHex: '#EAE0D5', sku: 'BP-HLC-M-OAT', stock: 11 },
        { size: 'L', color: 'Charcoal', colorHex: '#2E2522', sku: 'BP-HLC-L-CHR', stock: 7 },
      ],
    },
  ];

  for (const prod of productsData) {
    const existing = await prisma.product.findUnique({ where: { slug: prod.slug } });
    if (existing) {
      await prisma.product.update({
        where: { id: existing.id },
        data: {
          categoryId: categories[prod.categorySlug],
          name: prod.name,
          description: prod.description,
          regularPrice: prod.regularPrice,
          discountPrice: prod.discountPrice,
          isFeatured: prod.isFeatured,
          isNewArrival: prod.isNewArrival,
          isVisible: true,
          deletedAt: null,
        },
      });
      await prisma.productImage.deleteMany({ where: { productId: existing.id } });
      await prisma.productImage.createMany({
        data: prod.images.map((url, idx) => ({
          productId: existing.id,
          imageUrl: url,
          sortOrder: idx,
          isPrimary: idx === 0,
        })),
      });
      continue;
    }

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
          notes: 'Initial modest boutique catalog seed',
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

  console.log('Seeded BUTIK PUTRI modest women clothing catalog.');
}

main()
  .catch((err) => {
    console.error('Seed failed:', err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
