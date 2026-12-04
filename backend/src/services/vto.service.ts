import { prisma } from '../config/database.js';
import { env } from '../config/env.js';
import { AppError, BadRequestError, NotFoundError } from '../utils/errors.js';

export type FashnCategory = 'tops' | 'bottoms' | 'one-pieces';

function inferFashnCategory(categorySlug?: string | null): FashnCategory {
  const slug = (categorySlug || '').toLowerCase();
  if (slug.includes('dress') || slug.includes('kebaya') || slug.includes('jumpsuit')) {
    return 'one-pieces';
  }
  if (slug.includes('skirt') || slug.includes('trouser') || slug.includes('pant')) {
    return 'bottoms';
  }
  return 'tops';
}

async function fetchProductImageBuffer(imageUrl: string): Promise<{
  buffer: Buffer;
  mimeType: string;
}> {
  let response: Response;
  try {
    response = await fetch(imageUrl, {
      signal: AbortSignal.timeout(15000),
    });
  } catch {
    throw new AppError(
      'Unable to retrieve the selected product image for Virtual Try-On.',
      502,
      'PRODUCT_IMAGE_UNAVAILABLE'
    );
  }

  if (!response.ok) {
    throw new AppError(
      'Selected product image could not be loaded.',
      502,
      'PRODUCT_IMAGE_UNAVAILABLE'
    );
  }

  const contentType = response.headers.get('content-type')?.split(';')[0].trim() || 'image/jpeg';
  if (!contentType.startsWith('image/')) {
    throw new AppError(
      'Selected product asset is not a valid image.',
      400,
      'PRODUCT_IMAGE_INVALID'
    );
  }

  const arrayBuffer = await response.arrayBuffer();
  if (arrayBuffer.byteLength > 10 * 1024 * 1024) {
    throw new AppError('Product image is too large for processing.', 400, 'PRODUCT_IMAGE_TOO_LARGE');
  }

  return {
    buffer: Buffer.from(arrayBuffer),
    mimeType: contentType,
  };
}

export interface GenerateVtoInput {
  personImageBuffer: Buffer;
  personMimeType: string;
  productId: string;
  category?: FashnCategory;
}

export interface GenerateVtoResult {
  generatedImageUrl: string;
  mimeType: string;
  model: string;
  category: FashnCategory;
  product: {
    id: string;
    name: string;
    slug: string;
    primaryImageUrl: string;
  };
}

export async function generateVirtualTryOn(
  input: GenerateVtoInput
): Promise<GenerateVtoResult> {
  const product = await prisma.product.findFirst({
    where: {
      OR: [{ id: input.productId }, { slug: input.productId }],
      deletedAt: null,
      isVisible: true,
    },
    include: {
      category: { select: { slug: true } },
      images: {
        orderBy: [{ isPrimary: 'desc' }, { sortOrder: 'asc' }],
        take: 1,
      },
    },
  });

  if (!product) {
    throw new NotFoundError('Selected product was not found');
  }

  const primaryImage = product.images[0]?.imageUrl;
  if (!primaryImage) {
    throw new BadRequestError('Selected product does not have an image available for try-on');
  }

  const garment = await fetchProductImageBuffer(primaryImage);
  const fashnCategory = input.category ?? inferFashnCategory(product.category?.slug);

  const form = new FormData();
  form.append(
    'person_image',
    new Blob([new Uint8Array(input.personImageBuffer)], { type: input.personMimeType }),
    'person.jpg'
  );
  form.append(
    'garment_image',
    new Blob([new Uint8Array(garment.buffer)], { type: garment.mimeType }),
    'garment.jpg'
  );
  form.append('category', fashnCategory);

  let vtoResponse: Response;
  try {
    vtoResponse = await fetch(`${env.FASHN_VTO_URL}/generate`, {
      method: 'POST',
      body: form,
      signal: AbortSignal.timeout(120000),
    });
  } catch (err) {
    const msg = String((err as Error)?.message || '').toLowerCase();
    if (msg.includes('timeout') || msg.includes('aborted')) {
      throw new AppError(
        'Virtual Try-On processing timed out. Please try again.',
        504,
        'VTO_TIMEOUT'
      );
    }
    throw new AppError(
      'FASHN VTON v1.5 local service is not running. Please start vto-service on port 8001.',
      503,
      'VTO_SERVICE_UNAVAILABLE'
    );
  }

  if (!vtoResponse.ok) {
    const errJson = await vtoResponse.json().catch(() => ({}));
    throw new AppError(
      (errJson as { detail?: string }).detail ||
        'FASHN VTON image generation failed. Please try a clearer photo.',
      502,
      'VTO_GENERATION_FAILED'
    );
  }

  const outMime = vtoResponse.headers.get('content-type')?.split(';')[0].trim() || 'image/png';
  const outBuffer = Buffer.from(await vtoResponse.arrayBuffer());

  return {
    generatedImageUrl: `data:${outMime};base64,${outBuffer.toString('base64')}`,
    mimeType: outMime,
    model: 'fashn-vton-1.5',
    category: fashnCategory,
    product: {
      id: product.id,
      name: product.name,
      slug: product.slug,
      primaryImageUrl: primaryImage,
    },
  };
}
