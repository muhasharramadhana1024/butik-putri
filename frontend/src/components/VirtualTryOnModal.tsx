'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import {
  Camera,
  Upload,
  X,
  Sparkles,
  Loader2,
  RotateCcw,
  Trash2,
  Check,
  ShieldAlert,
  Video,
} from 'lucide-react';
import { ApiResponse, apiFetch } from '@/lib/api';
import { Product } from '@/types';
import { formatIDR } from '@/lib/format';
import { useLanguage } from '@/context/LanguageContext';

const ALLOWED_TYPES = new Set(['image/jpeg', 'image/jpg', 'image/png']);
const MAX_BYTES = 7 * 1024 * 1024;

interface VirtualTryOnModalProps {
  product: Product;
  isOpen: boolean;
  onClose: () => void;
}

interface VtoResult {
  generatedImageUrl: string;
  mimeType: string;
  model: string;
}

export function VirtualTryOnModal({
  product,
  isOpen,
  onClose,
}: VirtualTryOnModalProps) {
  const { t } = useLanguage();

  const [mode, setMode] = useState<'upload' | 'camera' | 'realtime'>('upload');
  const [personFile, setPersonFile] = useState<File | null>(null);
  const [personPreviewUrl, setPersonPreviewUrl] = useState<string | null>(null);

  // Camera state (Still Capture + Real-Time AR)
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const arCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const rafRef = useRef<number | null>(null);
  const poseRef = useRef<{ detectForVideo: (v: HTMLVideoElement, ts: number) => { landmarks?: Array<Array<{ x: number; y: number }>> }; close: () => void } | null>(null);

  const [cameraActive, setCameraActive] = useState(false);
  const [arActive, setArActive] = useState(false);
  const [arLoading, setArLoading] = useState(false);
  const [arScale, setArScale] = useState(1);
  const [arWidth, setArWidth] = useState(1);
  const [arOffsetY, setArOffsetY] = useState(0);
  const [arOpacity, setArOpacity] = useState(0.95);
  const arAdjustRef = useRef({ scale: 1, width: 1, offsetY: 0, opacity: 0.95 });
  const [capturedBlob, setCapturedBlob] = useState<Blob | null>(null);
  const [capturedPreviewUrl, setCapturedPreviewUrl] = useState<string | null>(null);

  useEffect(() => {
    arAdjustRef.current = {
      scale: arScale,
      width: arWidth,
      offsetY: arOffsetY,
      opacity: arOpacity,
    };
  }, [arScale, arWidth, arOffsetY, arOpacity]);

  const [consent, setConsent] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [result, setResult] = useState<VtoResult | null>(null);
  const [error, setError] = useState<string | null>(null);

  const productImage =
    product.images?.[0]?.imageUrl ||
    'https://images.unsplash.com/photo-1551163943-3f6a855d1153?auto=format&fit=crop&w=600&q=80';

  const stopCamera = useCallback(() => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (poseRef.current) {
      try {
        poseRef.current.close();
      } catch {
        // Ignore close errors
      }
      poseRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setCameraActive(false);
    setArActive(false);
    setArLoading(false);
  }, []);

  useEffect(() => {
    if (!isOpen) {
      stopCamera();
    }
    return () => {
      stopCamera();
    };
  }, [isOpen, stopCamera]);

  useEffect(() => {
    return () => {
      if (personPreviewUrl) URL.revokeObjectURL(personPreviewUrl);
    };
  }, [personPreviewUrl]);

  useEffect(() => {
    return () => {
      if (capturedPreviewUrl) URL.revokeObjectURL(capturedPreviewUrl);
    };
  }, [capturedPreviewUrl]);

  const handleClose = () => {
    stopCamera();
    onClose();
  };

  const clearSelectedPhoto = () => {
    if (personPreviewUrl) URL.revokeObjectURL(personPreviewUrl);
    setPersonFile(null);
    setPersonPreviewUrl(null);
    setResult(null);
    setError(null);
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setError(null);
    if (!ALLOWED_TYPES.has(file.type)) {
      setError(t('vto.invalidFormat'));
      return;
    }
    if (file.size > MAX_BYTES) {
      setError(t('vto.fileTooLarge'));
      return;
    }

    if (personPreviewUrl) URL.revokeObjectURL(personPreviewUrl);
    setPersonFile(file);
    setPersonPreviewUrl(URL.createObjectURL(file));
    setResult(null);
  };

  const startCamera = async () => {
    setError(null);
    if (
      typeof navigator === 'undefined' ||
      !navigator.mediaDevices ||
      !navigator.mediaDevices.getUserMedia
    ) {
      setError(t('vto.cameraUnsupported'));
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'user', width: { ideal: 1080 }, height: { ideal: 1440 } },
        audio: false,
      });
      streamRef.current = stream;
      setCameraActive(true);
      setCapturedBlob(null);
      if (capturedPreviewUrl) {
        URL.revokeObjectURL(capturedPreviewUrl);
        setCapturedPreviewUrl(null);
      }
      requestAnimationFrame(() => {
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
        }
      });
    } catch {
      setError(t('vto.cameraDenied'));
      setCameraActive(false);
    }
  };

  const startRealtimeAr = async () => {
    setError(null);
    if (
      typeof navigator === 'undefined' ||
      !navigator.mediaDevices ||
      !navigator.mediaDevices.getUserMedia
    ) {
      setError(t('vto.cameraUnsupported'));
      return;
    }

    setArLoading(true);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'user', width: { ideal: 640 }, height: { ideal: 480 } },
        audio: false,
      });
      streamRef.current = stream;
      setArActive(true);

      const { FilesetResolver, PoseLandmarker } = await import(
        '@mediapipe/tasks-vision'
      );
      const vision = await FilesetResolver.forVisionTasks(
        'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14/wasm'
      );
      let landmarker;
      try {
        landmarker = await PoseLandmarker.createFromOptions(vision, {
          baseOptions: {
            modelAssetPath:
              'https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task',
            delegate: 'GPU',
          },
          runningMode: 'VIDEO',
          numPoses: 1,
        });
      } catch {
        landmarker = await PoseLandmarker.createFromOptions(vision, {
          baseOptions: {
            modelAssetPath:
              'https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task',
            delegate: 'CPU',
          },
          runningMode: 'VIDEO',
          numPoses: 1,
        });
      }
      poseRef.current = landmarker;

      const garmentImg = new Image();
      garmentImg.crossOrigin = 'anonymous';
      const arTransparentSrc = productImage.startsWith('/images/products/')
        ? productImage.replace(/\.(jpg|jpeg|png|webp)$/i, '-ar.png')
        : productImage;
      garmentImg.onerror = () => {
        if (garmentImg.src !== productImage && !garmentImg.src.endsWith(productImage)) {
          garmentImg.src = productImage;
        }
      };
      garmentImg.src = arTransparentSrc;

      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
      }
      setArLoading(false);

      let lastTs = -1;
      const renderFrame = () => {
        const video = videoRef.current;
        const canvas = arCanvasRef.current;
        if (!video || !canvas || !streamRef.current) return;

        if (video.readyState >= 2) {
          if (canvas.width !== video.videoWidth || canvas.height !== video.videoHeight) {
            canvas.width = video.videoWidth || 640;
            canvas.height = video.videoHeight || 480;
          }
          const ctx = canvas.getContext('2d');
          if (ctx) {
            // Draw mirrored video frame
            ctx.save();
            ctx.translate(canvas.width, 0);
            ctx.scale(-1, 1);
            ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
            ctx.restore();

            const now = performance.now();
            if (poseRef.current && now !== lastTs) {
              lastTs = now;
              const poseRes = poseRef.current.detectForVideo(video, now);
              const lm = poseRes.landmarks?.[0];
              if (lm && lm[11] && lm[12] && garmentImg.complete && garmentImg.naturalWidth > 0) {
                // Mirror X coordinates to match mirrored video
                const ls = { x: (1 - lm[11].x) * canvas.width, y: lm[11].y * canvas.height };
                const rs = { x: (1 - lm[12].x) * canvas.width, y: lm[12].y * canvas.height };
                const lh = lm[23] ? { x: (1 - lm[23].x) * canvas.width, y: lm[23].y * canvas.height } : null;
                const rh = lm[24] ? { x: (1 - lm[24].x) * canvas.width, y: lm[24].y * canvas.height } : null;

                const shoulderDist = Math.hypot(ls.x - rs.x, ls.y - rs.y);
                const centerX = (ls.x + rs.x) / 2;
                const centerY = (ls.y + rs.y) / 2;
                const leftPoint = ls.x <= rs.x ? ls : rs;
                const rightPoint = ls.x <= rs.x ? rs : ls;
                const angle = Math.atan2(rightPoint.y - leftPoint.y, rightPoint.x - leftPoint.x);

                const adj = arAdjustRef.current;
                const torsoHeight =
                  lh && rh
                    ? Math.hypot(centerX - (lh.x + rh.x) / 2, centerY - (lh.y + rh.y) / 2) * 1.25
                    : shoulderDist * 1.65;
                const overlayW = shoulderDist * 1.55 * adj.scale * adj.width;
                const overlayH = Math.max(torsoHeight, shoulderDist * 1.55 * 1.15) * adj.scale;

                ctx.save();
                ctx.translate(centerX, centerY + overlayH * 0.42 + adj.offsetY);
                ctx.rotate(angle);
                ctx.globalAlpha = adj.opacity;
                ctx.drawImage(garmentImg, -overlayW / 2, -overlayH / 2, overlayW, overlayH);
                ctx.restore();
              }
            }
          }
        }
        rafRef.current = requestAnimationFrame(renderFrame);
      };

      rafRef.current = requestAnimationFrame(renderFrame);
    } catch {
      stopCamera();
      setError(t('vto.cameraDenied'));
    }
  };

  const captureArSnapshot = () => {
    const canvas = arCanvasRef.current;
    if (!canvas) return;
    setResult({
      generatedImageUrl: canvas.toDataURL('image/png'),
      mimeType: 'image/png',
      model: 'mediapipe-ar-overlay',
    });
  };

  const captureStillPhoto = () => {
    const video = videoRef.current;
    if (!video) return;

    const canvas = document.createElement('canvas');
    canvas.width = video.videoWidth || 720;
    canvas.height = video.videoHeight || 960;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    canvas.toBlob(
      (blob) => {
        if (!blob) return;
        if (capturedPreviewUrl) URL.revokeObjectURL(capturedPreviewUrl);
        setCapturedBlob(blob);
        setCapturedPreviewUrl(URL.createObjectURL(blob));
        stopCamera();
      },
      'image/jpeg',
      0.92
    );
  };

  const confirmCapturedPhoto = () => {
    if (!capturedBlob) return;
    if (capturedBlob.size > MAX_BYTES) {
      setError(t('vto.fileTooLarge'));
      return;
    }
    const file = new File([capturedBlob], `vto-camera-${Date.now()}.jpg`, {
      type: 'image/jpeg',
    });
    if (personPreviewUrl) URL.revokeObjectURL(personPreviewUrl);
    setPersonFile(file);
    setPersonPreviewUrl(URL.createObjectURL(file));
    setCapturedBlob(null);
    if (capturedPreviewUrl) {
      URL.revokeObjectURL(capturedPreviewUrl);
      setCapturedPreviewUrl(null);
    }
    setResult(null);
  };

  const handleGenerate = async () => {
    if (!personFile || !consent) return;
    setError(null);
    setGenerating(true);

    try {
      const formData = new FormData();
      formData.append('personImage', personFile);
      formData.append('productId', product.id);
      formData.append('consentAccepted', 'true');

      const res = await apiFetch<ApiResponse<VtoResult>>('/vto/generate', {
        method: 'POST',
        body: formData,
      });

      setResult(res.data);
    } catch (err) {
      setError((err as Error).message || 'Virtual Try-On generation failed.');
    } finally {
      setGenerating(false);
    }
  };

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label={t('vto.modalTitle')}
    >
      <div className="card-boutique max-h-[92vh] w-full max-w-4xl overflow-y-auto p-6 sm:p-8 space-y-6">
        {/* Header */}
        <div className="flex items-start justify-between gap-4 border-b border-[#EFE5E0] pb-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-full bg-blush-50 text-blush-400">
              <Sparkles className="h-5 w-5" />
            </div>
            <div>
              <h2 className="font-serif text-2xl font-semibold text-espresso-900">
                {t('vto.modalTitle')}
              </h2>
              <p className="text-xs text-espresso-500">{t('product.vtoBadge')}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleClose}
            aria-label={t('vto.closeBtn')}
            className="rounded-full p-2 text-espresso-500 hover:bg-ivory-100 hover:text-espresso-900"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {error && (
          <div className="rounded-xl border border-blush-200 bg-blush-50 px-4 py-3 text-xs text-blush-600">
            {error}
          </div>
        )}

        <div className="grid gap-6 lg:grid-cols-12">
          {/* Left: Selected Garment & Photo/AR Input */}
          <div className="lg:col-span-6 space-y-5">
            <div className="flex items-center gap-3.5 rounded-2xl border border-[#EFE5E0] bg-ivory-50 p-3.5 dark:border-[#382D2A] dark:bg-[#1D1716]">
              <img
                src={productImage}
                alt={product.name}
                className="h-16 w-12 rounded-xl object-cover shrink-0"
              />
              <div className="min-w-0">
                <p className="text-[10px] font-semibold uppercase tracking-widest text-champagne-700">
                  {t('vto.selectedGarment')}
                </p>
                <p className="font-serif text-base font-medium text-espresso-900 truncate">
                  {product.name}
                </p>
                <p className="text-xs font-semibold text-blush-500">
                  {formatIDR(product.discountPrice ?? product.regularPrice)}
                </p>
              </div>
            </div>

            {/* 3-Mode Switcher: Upload | Camera Photo | Real-Time AR */}
            <div className="grid grid-cols-3 gap-1.5 rounded-full border border-[#EFE5E0] bg-ivory-50 p-1 text-[11px] font-medium dark:border-[#382D2A] dark:bg-[#1D1716]">
              <button
                type="button"
                onClick={() => {
                  stopCamera();
                  setMode('upload');
                  setError(null);
                }}
                className={`inline-flex items-center justify-center gap-1.5 rounded-full py-2 transition-colors ${
                  mode === 'upload'
                    ? 'bg-blush-400 text-white'
                    : 'text-espresso-700 hover:text-blush-500'
                }`}
              >
                <Upload className="h-3.5 w-3.5" />
                <span className="truncate">{t('vto.uploadTab')}</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  stopCamera();
                  setMode('camera');
                  setError(null);
                }}
                className={`inline-flex items-center justify-center gap-1.5 rounded-full py-2 transition-colors ${
                  mode === 'camera'
                    ? 'bg-blush-400 text-white'
                    : 'text-espresso-700 hover:text-blush-500'
                }`}
              >
                <Camera className="h-3.5 w-3.5" />
                <span className="truncate">{t('vto.cameraTab')}</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  stopCamera();
                  clearSelectedPhoto();
                  setMode('realtime');
                  setError(null);
                }}
                className={`inline-flex items-center justify-center gap-1.5 rounded-full py-2 transition-colors ${
                  mode === 'realtime'
                    ? 'bg-blush-400 text-white'
                    : 'text-espresso-700 hover:text-blush-500'
                }`}
              >
                <Video className="h-3.5 w-3.5" />
                <span className="truncate">{t('vto.realtimeTab')}</span>
              </button>
            </div>

            {mode === 'realtime' ? (
              <div className="space-y-3 rounded-2xl border border-[#EFE5E0] bg-ivory-50 p-4 text-center dark:border-[#382D2A] dark:bg-[#1D1716]">
                <p className="text-xs text-espresso-500">{t('vto.realtimeHint')}</p>
                <video ref={videoRef} className="hidden" playsInline muted />
                {arActive ? (
                  <>
                    <div className="aspect-[4/3] w-full overflow-hidden rounded-xl bg-black relative">
                      <canvas ref={arCanvasRef} className="h-full w-full object-contain" />
                      {arLoading && (
                        <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-black/60 text-white text-xs">
                          <Loader2 className="h-6 w-6 animate-spin" />
                          <span>{t('vto.loadingAr')}</span>
                        </div>
                      )}
                    </div>
                    <div className="grid grid-cols-2 gap-2.5 rounded-xl border border-[#EFE5E0] bg-white/80 p-3 text-left text-[11px] dark:border-[#382D2A] dark:bg-[#171211]">
                      <label className="space-y-1">
                        <div className="flex justify-between font-medium text-espresso-700 dark:text-ivory-200">
                          <span>Ukuran</span>
                          <span>{Math.round(arScale * 100)}%</span>
                        </div>
                        <input
                          type="range"
                          min={0.6}
                          max={1.8}
                          step={0.05}
                          value={arScale}
                          onChange={(e) => setArScale(Number(e.target.value))}
                          className="w-full accent-blush-400"
                        />
                      </label>
                      <label className="space-y-1">
                        <div className="flex justify-between font-medium text-espresso-700 dark:text-ivory-200">
                          <span>Lebar</span>
                          <span>{Math.round(arWidth * 100)}%</span>
                        </div>
                        <input
                          type="range"
                          min={0.7}
                          max={1.5}
                          step={0.05}
                          value={arWidth}
                          onChange={(e) => setArWidth(Number(e.target.value))}
                          className="w-full accent-blush-400"
                        />
                      </label>
                      <label className="space-y-1">
                        <div className="flex justify-between font-medium text-espresso-700 dark:text-ivory-200">
                          <span>Posisi Atas/Bawah</span>
                          <span>{arOffsetY > 0 ? `+${arOffsetY}` : arOffsetY}px</span>
                        </div>
                        <input
                          type="range"
                          min={-100}
                          max={100}
                          step={5}
                          value={arOffsetY}
                          onChange={(e) => setArOffsetY(Number(e.target.value))}
                          className="w-full accent-blush-400"
                        />
                      </label>
                      <label className="space-y-1">
                        <div className="flex justify-between font-medium text-espresso-700 dark:text-ivory-200">
                          <span>Transparansi</span>
                          <span>{Math.round(arOpacity * 100)}%</span>
                        </div>
                        <input
                          type="range"
                          min={0.4}
                          max={1}
                          step={0.05}
                          value={arOpacity}
                          onChange={(e) => setArOpacity(Number(e.target.value))}
                          className="w-full accent-blush-400"
                        />
                      </label>
                    </div>
                    <div className="flex flex-wrap justify-center gap-2">
                      <button
                        type="button"
                        onClick={captureArSnapshot}
                        disabled={arLoading}
                        className="btn-primary px-4 py-2 text-xs"
                      >
                        <Camera className="h-3.5 w-3.5" />
                        {t('vto.snapshotBtn')}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setArScale(1);
                          setArWidth(1);
                          setArOffsetY(0);
                          setArOpacity(0.95);
                        }}
                        className="btn-secondary px-3 py-2 text-xs"
                      >
                        Reset
                      </button>
                      <button
                        type="button"
                        onClick={stopCamera}
                        className="btn-secondary px-4 py-2 text-xs"
                      >
                        {t('vto.stopRealtime')}
                      </button>
                    </div>
                  </>
                ) : (
                  <div className="py-8 space-y-3">
                    <Video className="mx-auto h-9 w-9 text-blush-400" />
                    <button
                      type="button"
                      onClick={startRealtimeAr}
                      className="btn-primary px-5 py-2.5 text-xs"
                    >
                      <Video className="h-4 w-4" />
                      {t('vto.startRealtime')}
                    </button>
                  </div>
                )}
              </div>
            ) : personPreviewUrl ? (
              <div className="space-y-3">
                <div className="aspect-[3/4] max-h-80 w-full overflow-hidden rounded-2xl border border-[#EFE5E0] bg-ivory-100">
                  <img
                    src={personPreviewUrl}
                    alt="Personal photo preview"
                    className="h-full w-full object-contain"
                  />
                </div>
                <div className="flex flex-wrap gap-2">
                  <label className="btn-secondary cursor-pointer px-4 py-2 text-xs">
                    {t('vto.replacePhoto')}
                    <input
                      type="file"
                      accept=".jpg,.jpeg,.png,image/jpeg,image/png"
                      onChange={handleFileChange}
                      className="hidden"
                    />
                  </label>
                  <button
                    type="button"
                    onClick={clearSelectedPhoto}
                    className="btn-secondary px-4 py-2 text-xs text-blush-600"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    {t('vto.removePhoto')}
                  </button>
                </div>
              </div>
            ) : mode === 'upload' ? (
              <label className="flex cursor-pointer flex-col items-center justify-center gap-3 rounded-2xl border-2 border-dashed border-[#E5D8D1] bg-ivory-50/70 p-8 text-center transition-colors hover:border-blush-400 dark:border-[#463834] dark:bg-[#1D1716]">
                <div className="flex h-12 w-12 items-center justify-center rounded-full bg-white text-blush-400 shadow-sm dark:bg-[#231C1A]">
                  <Upload className="h-5 w-5" />
                </div>
                <div>
                  <p className="text-sm font-medium text-espresso-900">
                    {t('vto.choosePhoto')}
                  </p>
                  <p className="mt-1 text-xs text-espresso-500">{t('vto.uploadHint')}</p>
                </div>
                <input
                  type="file"
                  accept=".jpg,.jpeg,.png,image/jpeg,image/png"
                  onChange={handleFileChange}
                  className="hidden"
                />
              </label>
            ) : (
              <div className="space-y-3 rounded-2xl border border-[#EFE5E0] bg-ivory-50 p-4 text-center dark:border-[#382D2A] dark:bg-[#1D1716]">
                {cameraActive ? (
                  <>
                    <div className="aspect-[3/4] max-h-72 w-full overflow-hidden rounded-xl bg-black">
                      <video
                        ref={videoRef}
                        autoPlay
                        playsInline
                        muted
                        className="h-full w-full object-cover"
                      />
                    </div>
                    <div className="flex justify-center gap-2">
                      <button
                        type="button"
                        onClick={captureStillPhoto}
                        className="btn-primary px-5 py-2 text-xs"
                      >
                        <Camera className="h-4 w-4" />
                        {t('vto.capturePhoto')}
                      </button>
                      <button
                        type="button"
                        onClick={stopCamera}
                        className="btn-secondary px-4 py-2 text-xs"
                      >
                        {t('vto.closeCamera')}
                      </button>
                    </div>
                  </>
                ) : capturedPreviewUrl ? (
                  <>
                    <div className="aspect-[3/4] max-h-72 w-full overflow-hidden rounded-xl bg-black">
                      <img
                        src={capturedPreviewUrl}
                        alt="Captured preview"
                        className="h-full w-full object-contain"
                      />
                    </div>
                    <div className="flex justify-center gap-2">
                      <button
                        type="button"
                        onClick={confirmCapturedPhoto}
                        className="btn-primary px-4 py-2 text-xs"
                      >
                        <Check className="h-4 w-4" />
                        {t('vto.confirmPhoto')}
                      </button>
                      <button
                        type="button"
                        onClick={startCamera}
                        className="btn-secondary px-4 py-2 text-xs"
                      >
                        <RotateCcw className="h-3.5 w-3.5" />
                        {t('vto.retakePhoto')}
                      </button>
                    </div>
                  </>
                ) : (
                  <div className="py-8 space-y-3">
                    <Camera className="mx-auto h-9 w-9 text-blush-400" />
                    <button
                      type="button"
                      onClick={startCamera}
                      className="btn-primary px-5 py-2.5 text-xs"
                    >
                      <Camera className="h-4 w-4" />
                      {t('vto.openCamera')}
                    </button>
                  </div>
                )}
              </div>
            )}

            {mode !== 'realtime' && (
              <>
                <div className="space-y-2.5 text-xs">
                  <label className="flex items-start gap-2.5 cursor-pointer text-espresso-700">
                    <input
                      type="checkbox"
                      checked={consent}
                      onChange={(e) => setConsent(e.target.checked)}
                      className="mt-0.5 accent-blush-500"
                    />
                    <span>{t('vto.consentLabel')}</span>
                  </label>
                  <div className="flex items-start gap-2 rounded-xl border border-champagne-300 bg-champagne-100/40 p-3 text-[11px] text-espresso-600 dark:border-[#463834]">
                    <ShieldAlert className="h-4 w-4 shrink-0 text-champagne-700 mt-0.5" />
                    <span>{t('vto.disclaimer')}</span>
                  </div>
                </div>

                <button
                  type="button"
                  disabled={!personFile || !consent || generating}
                  onClick={handleGenerate}
                  className="btn-primary w-full"
                >
                  {generating ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      {t('vto.generating')}
                    </>
                  ) : (
                    <>
                      <Sparkles className="h-4 w-4" />
                      {t('vto.generateBtn')}
                    </>
                  )}
                </button>
              </>
            )}
          </div>

          {/* Right: Generated Result */}
          <div className="lg:col-span-6 flex flex-col justify-between rounded-2xl border border-[#EFE5E0] bg-ivory-50 p-5 dark:border-[#382D2A] dark:bg-[#1D1716]">
            <div className="space-y-3">
              <h3 className="font-serif text-lg font-semibold text-espresso-900">
                {t('vto.resultTitle')}
              </h3>

              {generating ? (
                <div className="flex aspect-[3/4] flex-col items-center justify-center gap-3 rounded-2xl border border-dashed border-champagne-300 bg-white/60 p-6 text-center dark:bg-[#231C1A]/60">
                  <Loader2 className="h-8 w-8 animate-spin text-blush-400" />
                  <p className="text-xs font-medium text-espresso-700">
                    {t('vto.generating')}
                  </p>
                </div>
              ) : result ? (
                <div className="space-y-3">
                  <div className="aspect-[3/4] overflow-hidden rounded-2xl border border-[#EFE5E0] bg-white dark:border-[#382D2A] dark:bg-[#231C1A]">
                    <img
                      src={result.generatedImageUrl}
                      alt={`Virtual Try-On ${product.name}`}
                      className="h-full w-full object-contain"
                    />
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {mode !== 'realtime' && (
                      <>
                        <button
                          type="button"
                          onClick={handleGenerate}
                          className="btn-secondary px-4 py-2 text-xs"
                        >
                          <RotateCcw className="h-3.5 w-3.5" />
                          {t('vto.retryBtn')}
                        </button>
                        <button
                          type="button"
                          onClick={clearSelectedPhoto}
                          className="btn-secondary px-4 py-2 text-xs"
                        >
                          {t('vto.changePhotoBtn')}
                        </button>
                      </>
                    )}
                    <button
                      type="button"
                      onClick={() => setResult(null)}
                      className="btn-secondary px-4 py-2 text-xs text-blush-600"
                    >
                      {t('vto.clearResultBtn')}
                    </button>
                  </div>
                </div>
              ) : (
                <div className="flex aspect-[3/4] flex-col items-center justify-center gap-2 rounded-2xl border border-dashed border-champagne-300 bg-white/50 p-6 text-center dark:border-[#463834] dark:bg-[#231C1A]/50">
                  <Sparkles className="h-8 w-8 text-champagne-500" />
                  <p className="text-xs text-espresso-500">{t('vto.disclaimer')}</p>
                </div>
              )}
            </div>

            <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-[#EFE5E0] pt-4">
              <Link
                href="/catalog"
                onClick={handleClose}
                className="btn-secondary px-4 py-2 text-xs"
              >
                {t('vto.tryAnotherBtn')}
              </Link>
              <button
                type="button"
                onClick={handleClose}
                className="btn-primary px-5 py-2 text-xs"
              >
                {t('vto.closeBtn')}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
