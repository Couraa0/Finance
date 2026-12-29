import { useCallback, useEffect, useRef, useState, type ChangeEvent } from 'react';
import { createPortal } from 'react-dom';
import {
  Camera,
  ImagePlus,
  Loader2,
  RefreshCw,
  RotateCcw,
  Sparkles,
  X,
} from 'lucide-react';
import { compressReceiptImage } from '@/lib/receipt-ocr';
import {
  registerOpenModal,
  useSwipeDownToClose,
} from '@/components/common/SwipeDismissModal';

export interface CapturedReceiptPayload {
  blob: Blob;
  dataUrl: string;
  fileName: string;
}

interface ReceiptCameraModalProps {
  open: boolean;
  onClose: () => void;
  onCapture: (payload: CapturedReceiptPayload) => void;
}

export function ReceiptCameraModal({
  open,
  onClose,
  onCapture,
}: ReceiptCameraModalProps) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const nativeCamInputRef = useRef<HTMLInputElement>(null);
  const galleryInputRef = useRef<HTMLInputElement>(null);

  const [facingMode, setFacingMode] = useState<'environment' | 'user'>('environment');
  const [streamState, setStreamState] = useState<'loading' | 'ready' | 'error'>('loading');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [captured, setCaptured] = useState<CapturedReceiptPayload | null>(null);
  const [processing, setProcessing] = useState(false);
  const { sheetRef, backdropRef, handlers } = useSwipeDownToClose({
    onClose: () => {
      stopStream();
      onClose();
    },
    threshold: 95,
  });

  const stopStream = useCallback(() => {
    if (streamRef.current) {
      for (const track of streamRef.current.getTracks()) {
        track.stop();
      }
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
  }, []);

  const startStream = useCallback(
    async (mode: 'environment' | 'user') => {
      stopStream();
      setStreamState('loading');
      setErrorMessage(null);

      if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
        setStreamState('error');
        setErrorMessage('Browser ini tidak mendukung preview kamera langsung.');
        return;
      }

      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: {
            facingMode: { ideal: mode },
            width: { ideal: 1280 },
            height: { ideal: 1920 },
          },
          audio: false,
        });
        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play().catch(() => undefined);
        }
        setStreamState('ready');
      } catch (err) {
        const name = (err as DOMException)?.name || '';
        if (name === 'NotAllowedError' || name === 'PermissionDeniedError') {
          setErrorMessage('Izin kamera ditolak. Aktifkan izin kamera atau pilih foto dari galeri.');
        } else if (name === 'NotFoundError' || name === 'DevicesNotFoundError') {
          setErrorMessage('Kamera tidak ditemukan pada perangkat ini.');
        } else {
          setErrorMessage('Tidak dapat membuka preview kamera. Coba gunakan galeri atau kamera HP.');
        }
        setStreamState('error');
      }
    },
    [stopStream]
  );

  const onCloseRef = useRef(onClose);
  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  useEffect(() => {
    if (!open) return;
    return registerOpenModal(() => {
      stopStream();
      onCloseRef.current();
    });
  }, [open, stopStream]);

  useEffect(() => {
    if (!open) {
      stopStream();
      setCaptured(null);
      return;
    }
    if (!captured) {
      void startStream(facingMode);
    }
    return () => {
      stopStream();
    };
  }, [open, facingMode, captured, startStream, stopStream]);

  if (!open || typeof document === 'undefined') return null;

  const handleCapturePhoto = async () => {
    const video = videoRef.current;
    if (!video || video.videoWidth === 0 || video.videoHeight === 0) return;

    setProcessing(true);
    try {
      const maxDim = 1280;
      const ratio = Math.min(1, maxDim / Math.max(video.videoWidth, video.videoHeight));
      const w = Math.max(1, Math.round(video.videoWidth * ratio));
      const h = Math.max(1, Math.round(video.videoHeight * ratio));

      const canvas = document.createElement('canvas');
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      if (facingMode === 'user') {
        ctx.translate(w, 0);
        ctx.scale(-1, 1);
      }
      ctx.drawImage(video, 0, 0, w, h);

      const dataUrl = canvas.toDataURL('image/jpeg', 0.85);
      const blob = await new Promise<Blob>((resolve, reject) => {
        canvas.toBlob(
          (b) => (b ? resolve(b) : reject(new Error('Gagal mengambil foto'))),
          'image/jpeg',
          0.85
        );
      });

      stopStream();
      setCaptured({
        blob,
        dataUrl,
        fileName: `struk_${Date.now()}.jpg`,
      });
    } finally {
      setProcessing(false);
    }
  };

  const handleFilePick = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setProcessing(true);
    try {
      const { blob, dataUrl } = await compressReceiptImage(file, 1280, 0.82);
      stopStream();
      setCaptured({
        blob,
        dataUrl,
        fileName: file.name || `struk_${Date.now()}.jpg`,
      });
    } finally {
      setProcessing(false);
    }
  };

  const handleRetake = () => {
    setCaptured(null);
  };

  const handleConfirm = () => {
    if (!captured) return;
    const payload = captured;
    setCaptured(null);
    stopStream();
    onCapture(payload);
  };

  return createPortal(
    <div
      ref={backdropRef}
      role="dialog"
      aria-modal="true"
      data-no-page-swipe="true"
      data-no-pull-refresh="true"
      onTouchStart={(e) => e.stopPropagation()}
      onTouchMove={(e) => e.stopPropagation()}
      onTouchEnd={(e) => e.stopPropagation()}
      onTouchCancel={(e) => e.stopPropagation()}
      className="fixed inset-0 z-[85] bg-slate-950 text-white flex flex-col"
    >
      <div ref={sheetRef} {...handlers} className="flex-1 flex flex-col min-h-0">
      {/* Subtle swipe-down indicator pill */}
      <div aria-hidden="true" className="relative z-10 flex justify-center pt-safe pt-2">
        <span className="w-10 h-1 rounded-full bg-white/35" />
      </div>
      {/* Hidden inputs for gallery / native camera fallback */}
      <input
        ref={nativeCamInputRef}
        type="file"
        accept="image/*"
        capture="environment"
        className="hidden"
        onChange={handleFilePick}
      />
      <input
        ref={galleryInputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={handleFilePick}
      />

      {/* Top Bar */}
      <div className="relative z-10 px-4 pt-safe pt-3 pb-2 flex items-center justify-between bg-gradient-to-b from-black/70 to-transparent">
        <button
          type="button"
          onClick={() => {
            stopStream();
            onClose();
          }}
          aria-label="Tutup kamera"
          className="w-10 h-10 rounded-full bg-white/15 backdrop-blur-md flex items-center justify-center text-white"
        >
          <X size={20} />
        </button>

        <div className="text-center">
          <p className="text-xs font-extrabold tracking-wide">Scan Foto Struk</p>
          <p className="text-[10.5px] text-white/75">
            {captured ? 'Periksa hasil foto' : 'Arahkan struk ke dalam bingkai'}
          </p>
        </div>

        {!captured ? (
          <button
            type="button"
            onClick={() => setFacingMode((m) => (m === 'environment' ? 'user' : 'environment'))}
            aria-label="Ganti kamera"
            className="w-10 h-10 rounded-full bg-white/15 backdrop-blur-md flex items-center justify-center text-white"
          >
            <RefreshCw size={18} />
          </button>
        ) : (
          <div className="w-10 h-10" />
        )}
      </div>

      {/* Main Viewport */}
      <div className="relative flex-1 flex items-center justify-center overflow-hidden bg-black">
        {captured ? (
          <img
            src={captured.dataUrl}
            alt="Hasil Foto Struk"
            className="w-full h-full object-contain bg-black"
          />
        ) : (
          <>
            <video
              ref={videoRef}
              autoPlay
              playsInline
              muted
              className={`w-full h-full object-cover ${
                facingMode === 'user' ? 'scale-x-[-1]' : ''
              } ${streamState === 'ready' ? 'opacity-100' : 'opacity-0'}`}
            />

            {/* Framing Guide Overlay */}
            {streamState === 'ready' && (
              <div className="pointer-events-none absolute inset-0 flex items-center justify-center p-8">
                <div className="w-full max-w-xs aspect-[3/4] relative rounded-2xl border border-white/25 shadow-[0_0_0_9999px_rgba(0,0,0,0.42)]">
                  <span className="absolute -top-0.5 -left-0.5 w-7 h-7 border-t-4 border-l-4 border-white rounded-tl-xl" />
                  <span className="absolute -top-0.5 -right-0.5 w-7 h-7 border-t-4 border-r-4 border-white rounded-tr-xl" />
                  <span className="absolute -bottom-0.5 -left-0.5 w-7 h-7 border-b-4 border-l-4 border-white rounded-bl-xl" />
                  <span className="absolute -bottom-0.5 -right-0.5 w-7 h-7 border-b-4 border-r-4 border-white rounded-br-xl" />
                </div>
              </div>
            )}

            {streamState === 'loading' && (
              <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 text-white/85">
                <Loader2 size={28} className="animate-spin" />
                <p className="text-xs font-semibold">Membuka preview kamera...</p>
              </div>
            )}

            {streamState === 'error' && (
              <div className="absolute inset-0 flex flex-col items-center justify-center p-6 text-center space-y-4">
                <div className="w-16 h-16 rounded-3xl bg-white/10 flex items-center justify-center">
                  <Camera size={28} className="text-white/80" />
                </div>
                <div className="space-y-1 max-w-xs">
                  <p className="text-sm font-extrabold">Preview Kamera Tidak Tersedia</p>
                  <p className="text-xs text-white/75 leading-relaxed">{errorMessage}</p>
                </div>
                <div className="flex flex-wrap items-center justify-center gap-2">
                  <button
                    type="button"
                    onClick={() => nativeCamInputRef.current?.click()}
                    className="h-10 px-4 rounded-full bg-white text-slate-900 text-xs font-extrabold flex items-center gap-1.5"
                  >
                    <Camera size={15} /> Kamera HP
                  </button>
                  <button
                    type="button"
                    onClick={() => galleryInputRef.current?.click()}
                    className="h-10 px-4 rounded-full bg-white/15 border border-white/25 text-white text-xs font-bold flex items-center gap-1.5"
                  >
                    <ImagePlus size={15} /> Pilih dari Galeri
                  </button>
                </div>
              </div>
            )}
          </>
        )}
      </div>

      {/* Bottom Controls */}
      <div className="relative z-10 px-5 pt-4 pb-safe pb-5 bg-gradient-to-t from-black/85 to-black/40">
        {captured ? (
          <div className="max-w-sm mx-auto grid grid-cols-2 gap-3">
            <button
              type="button"
              onClick={handleRetake}
              className="h-12 rounded-2xl bg-white/15 border border-white/25 text-white text-xs font-extrabold flex items-center justify-center gap-2"
            >
              <RotateCcw size={16} /> Foto Ulang
            </button>
            <button
              type="button"
              onClick={handleConfirm}
              className="h-12 rounded-2xl bg-sky-600 hover:bg-sky-500 text-white text-xs font-extrabold flex items-center justify-center gap-2 shadow-lg"
            >
              <Sparkles size={16} /> Ekstrak Struk
            </button>
          </div>
        ) : (
          <div className="max-w-sm mx-auto flex items-center justify-between">
            <button
              type="button"
              disabled={processing}
              onClick={() => galleryInputRef.current?.click()}
              className="flex flex-col items-center gap-1 text-white/90 w-16"
            >
              <span className="w-11 h-11 rounded-full bg-white/15 backdrop-blur-md flex items-center justify-center">
                <ImagePlus size={19} />
              </span>
              <span className="text-[10.5px] font-bold">Galeri</span>
            </button>

            <button
              type="button"
              disabled={streamState !== 'ready' || processing}
              onClick={() => void handleCapturePhoto()}
              aria-label="Ambil foto struk"
              className="w-[74px] h-[74px] rounded-full border-4 border-white/90 p-1 flex items-center justify-center disabled:opacity-40 active:scale-95 transition-transform"
            >
              <span className="w-full h-full rounded-full bg-white flex items-center justify-center text-slate-900">
                {processing ? (
                  <Loader2 size={22} className="animate-spin" />
                ) : (
                  <span className="w-12 h-12 rounded-full border-2 border-slate-900/10" />
                )}
              </span>
            </button>

            <button
              type="button"
              disabled={processing}
              onClick={() => nativeCamInputRef.current?.click()}
              className="flex flex-col items-center gap-1 text-white/90 w-16"
            >
              <span className="w-11 h-11 rounded-full bg-white/15 backdrop-blur-md flex items-center justify-center">
                <Camera size={19} />
              </span>
              <span className="text-[10.5px] font-bold">Native</span>
            </button>
          </div>
        )}
      </div>
      </div>
    </div>,
    document.body
  );
}
