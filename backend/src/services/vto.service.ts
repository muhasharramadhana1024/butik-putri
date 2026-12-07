import fs from 'node:fs/promises';
import path from 'node:path';
import { Client, handle_file } from '@gradio/client';
import { prisma } from '../config/database.js';
import { env } from '../config/env.js';
import { AppError, BadRequestError, NotFoundError } from '../utils/errors.js';

export type FashnCategory = 'tops' | 'bottoms' | 'one-pieces';

function mimeTypeFromExtension(filePath: string): string {
  const ext = path.extname(filePath).toLowerCase();
  if (ext === '.png') return 'image/png';
  if (ext === '.webp') return 'image/webp';
  return 'image/jpeg';
}

async function fetchImageBuffer(imageUrl: string): Promise<{
  buffer: Buffer;
  mimeType: string;
}> {
  let targetUrl = imageUrl;

  if (imageUrl.startsWith('/')) {
    const publicDir = path.resolve(process.cwd(), '../frontend/public');
    const localPath = path.resolve(publicDir, imageUrl.replace(/^\/+/, ''));
    if (localPath.startsWith(publicDir + path.sep)) {
      try {
        const buffer = await fs.readFile(localPath);
        return {
          buffer,
          mimeType: mimeTypeFromExtension(localPath),
        };
      } catch {
        // Fall back to fetching from FRONTEND_URL if not found on local disk.
      }
    }
    targetUrl = `${env.FRONTEND_URL.replace(/\/+$/, '')}${imageUrl}`;
  }

  let response: Response;
  try {
    response = await fetch(targetUrl, {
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

  const contentType =
    response.headers.get('content-type')?.split(';')[0].trim() || 'image/jpeg';
  if (!contentType.startsWith('image/')) {
    throw new AppError(
      'Selected product asset is not a valid image.',
      400,
      'PRODUCT_IMAGE_INVALID'
    );
  }

  const arrayBuffer = await response.arrayBuffer();
  if (arrayBuffer.byteLength > 10 * 1024 * 1024) {
    throw new AppError(
      'Product image is too large for processing.',
      400,
      'PRODUCT_IMAGE_TOO_LARGE'
    );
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
    throw new BadRequestError(
      'Selected product does not have an image available for try-on'
    );
  }

  const garment = await fetchImageBuffer(primaryImage);
  const personBlob = new Blob([new Uint8Array(input.personImageBuffer)], {
    type: input.personMimeType,
  });
  const garmentBlob = new Blob([new Uint8Array(garment.buffer)], {
    type: garment.mimeType,
  });

  let prediction: { data?: unknown[] };
  try {
    const client = await Client.connect(
      env.HF_VTO_SPACE,
      env.HF_TOKEN ? { token: env.HF_TOKEN as `hf_${string}` } : undefined
    );

    prediction = (await Promise.race([
      client.predict('/tryon', {
        dict: {
          background: handle_file(personBlob),
          layers: [],
          composite: null,
        },
        garm_img: handle_file(garmentBlob),
        garment_des: `${product.name} modest women's fashion garment`,
        is_checked: true,
        is_checked_crop: false,
        denoise_steps: 30,
        seed: 42,
      }),
      new Promise<never>((_, reject) =>
        setTimeout(() => reject(new Error('VTO generation timeout')), 90000)
      ),
    ])) as { data?: unknown[] };
  } catch (err) {
    const msg = String((err as Error)?.message || '').toLowerCase();
    if (msg.includes('timeout') || msg.includes('aborted')) {
      throw new AppError(
        'Virtual Try-On queue timed out. Please try again in a moment.',
        504,
        'VTO_TIMEOUT'
      );
    }
    if (msg.includes('quota') || msg.includes('zerogpu') || msg.includes('exceeded')) {
      throw new AppError(
        'Free Hugging Face GPU daily quota reached. Please try again later or set HF_TOKEN.',
        429,
        'VTO_QUOTA_EXCEEDED'
      );
    }
    throw new AppError(
      'Virtual Try-On service is temporarily busy. Please try again.',
      502,
      'VTO_GENERATION_FAILED'
    );
  }

  const firstOutput = prediction.data?.[0] as
    | string
    | { url?: string; path?: string }
    | undefined;
  const outputUrl =
    typeof firstOutput === 'string' ? firstOutput : firstOutput?.url;

  if (!outputUrl) {
    throw new AppError(
      'The AI model did not return a generated image. Please try another photo.',
      502,
      'VTO_GENERATION_FAILED'
    );
  }

  // Fetch the temporary Gradio output image into memory and return as data URL
  const outImg = await fetchImageBuffer(outputUrl);
  const dataUrl = `data:${outImg.mimeType};base64,${outImg.buffer.toString('base64')}`;

  return {
    generatedImageUrl: dataUrl,
    mimeType: outImg.mimeType,
    model: env.HF_VTO_SPACE,
    product: {
      id: product.id,
      name: product.name,
      slug: product.slug,
      primaryImageUrl: primaryImage,
    },
  };
}
