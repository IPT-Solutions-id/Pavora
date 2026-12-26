import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  Camera,
  CheckCircle2,
  ExternalLink,
  Lock,
  MapPin,
  Navigation,
  RefreshCw,
  RotateCcw,
  ShieldCheck,
  SwitchCamera,
  X,
} from 'lucide-react';
import { EmployeeRecord } from '../../data/masterAdminData';
import {
  ActivityCameraCaptureResult,
  ActivityGpsStatus,
  DevicePermissionStepState,
  captureWatermarkedActivityPhoto,
  evaluateDevicePermissionsChecklist,
  formatGpsCoordinateText,
  formatTimestampCameraLabel,
  mapBrowserPermissionState,
} from '../../utils/activityTimestampCamera';
import { buildGoogleMapsUrl } from '../../utils/mapsUrl';
import { useToast } from '../shared/FeedbackProvider';

interface ActivityTimestampCameraModalProps {
  employee: EmployeeRecord;
  targetEntityName: string;
  targetBranchName: string;
  onClose: () => void;
  onConfirmCapture: (capture: ActivityCameraCaptureResult) => void;
}

type ModalPhase = 'checklist' | 'camera';

function getPermissionBadgeMeta(state: DevicePermissionStepState, isBusy: boolean): {
  label: string;
  badgeClass: string;
} {
  if (isBusy) {
    return {
      label: 'Meminta Izin...',
      badgeClass: 'bg-[#EAF2FF] text-[#1468E8] border-[#C9DDFB]',
    };
  }
  switch (state) {
    case 'granted':
      return {
        label: 'Diizinkan',
        badgeClass: 'bg-[#F0FDF4] text-[#16A36A] border-[#BBF7D0]',
      };
    case 'denied':
      return {
        label: 'Diblokir Browser',
        badgeClass: 'bg-[#FEF2F2] text-[#DC3545] border-[#FECACA]',
      };
    case 'unsupported':
      return {
        label: 'Tidak Didukung',
        badgeClass: 'bg-[#F1F5F9] text-[#64748B] border-[#CBD5E1]',
      };
    case 'checking':
      return {
        label: 'Memeriksa...',
        badgeClass: 'bg-[#F5F7FA] text-[#64748B] border-[#E2E8F0]',
      };
    case 'prompt':
    default:
      return {
        label: 'Perlu Izin',
        badgeClass: 'bg-[#FFF8EB] text-[#B87D00] border-[#FDE68A]',
      };
  }
}

export const ActivityTimestampCameraModal: React.FC<ActivityTimestampCameraModalProps> = ({
  employee,
  targetEntityName,
  targetBranchName,
  onClose,
  onConfirmCapture,
}) => {
  const toast = useToast();
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const gpsWatchIdRef = useRef<number | null>(null);
  const gpsRequestIdRef = useRef(0);
  const geocodeAbortRef = useRef<AbortController | null>(null);
  const lastGeocodedKeyRef = useRef<string>('');
  const isMountedRef = useRef(true);

  // 2-step Device Permissions Checklist state
  const [modalPhase, setModalPhase] = useState<ModalPhase>('checklist');
  const [cameraPermState, setCameraPermState] = useState<DevicePermissionStepState>('checking');
  const [gpsPermState, setGpsPermState] = useState<DevicePermissionStepState>('checking');
  const [cameraPermBusy, setCameraPermBusy] = useState(false);
  const [cameraPermDetail, setCameraPermDetail] = useState('');
  const [grantAllBusy, setGrantAllBusy] = useState(false);

  const [facingMode, setFacingMode] = useState<'environment' | 'user'>('environment');
  const [cameraRestartNonce, setCameraRestartNonce] = useState(0);
  const [cameraStatus, setCameraStatus] = useState<'initializing' | 'ready' | 'error'>(
    'initializing'
  );
  const [cameraError, setCameraError] = useState('');

  const [nowTick, setNowTick] = useState<Date>(() => new Date());
  const [gpsState, setGpsState] = useState<{
    status: 'idle' | 'searching' | ActivityGpsStatus;
    lat?: number;
    lng?: number;
    accuracyMeters?: number;
    address?: string;
    addressStatus: 'idle' | 'loading' | 'resolved' | 'unavailable';
    message: string;
  }>({
    status: 'idle',
    addressStatus: 'idle',
    message: 'Klik "Izinkan & Kunci GPS" untuk mengunci koordinat & alamat jalan perangkat.',
  });

  const [capturedPreview, setCapturedPreview] = useState<ActivityCameraCaptureResult | null>(null);

  const permissionsSummary = useMemo(
    () => evaluateDevicePermissionsChecklist(cameraPermState, gpsPermState),
    [cameraPermState, gpsPermState]
  );

  // Live 1-second timestamp clock while modal is open
  useEffect(() => {
    const timer = window.setInterval(() => {
      setNowTick(new Date());
    }, 1000);
    return () => window.clearInterval(timer);
  }, []);

  const clearGpsWatch = useCallback(() => {
    if (
      gpsWatchIdRef.current !== null &&
      typeof navigator !== 'undefined' &&
      'geolocation' in navigator
    ) {
      navigator.geolocation.clearWatch(gpsWatchIdRef.current);
      gpsWatchIdRef.current = null;
    }
    if (geocodeAbortRef.current) {
      geocodeAbortRef.current.abort();
      geocodeAbortRef.current = null;
    }
  }, []);

  const stopCameraTracks = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
  }, []);

  const fetchReverseGeocode = useCallback((lat: number, lng: number, forceRefresh = false) => {
    const key = `${lat.toFixed(4)},${lng.toFixed(4)}`;
    if (!forceRefresh && lastGeocodedKeyRef.current === key) {
      return;
    }
    lastGeocodedKeyRef.current = key;

    if (geocodeAbortRef.current) {
      geocodeAbortRef.current.abort();
    }
    const controller = new AbortController();
    geocodeAbortRef.current = controller;

    setGpsState((prev) => ({
      ...prev,
      addressStatus: 'loading',
    }));

    fetch(
      `/api/geocode/reverse?lat=${encodeURIComponent(lat.toFixed(6))}&lng=${encodeURIComponent(
        lng.toFixed(6)
      )}`,
      { signal: controller.signal }
    )
      .then((res) => res.json() as Promise<{ ok?: boolean; address?: string }>)
      .then((data) => {
        if (!isMountedRef.current || controller.signal.aborted) return;
        const resolved = typeof data?.address === 'string' ? data.address.trim() : '';
        setGpsState((prev) => ({
          ...prev,
          address: resolved || prev.address,
          addressStatus: resolved ? 'resolved' : 'unavailable',
        }));
      })
      .catch(() => {
        if (!isMountedRef.current || controller.signal.aborted) return;
        setGpsState((prev) => ({
          ...prev,
          addressStatus: prev.address ? 'resolved' : 'unavailable',
        }));
      });
  }, []);

  // Synchronous-start Geolocation requester (preserves direct user gesture for browser permission popup)
  const requestGpsLock = useCallback(
    (notifyUser = false): Promise<boolean> => {
      clearGpsWatch();
      lastGeocodedKeyRef.current = '';
      gpsRequestIdRef.current += 1;
      const currentReqId = gpsRequestIdRef.current;

      if (typeof navigator === 'undefined' || !('geolocation' in navigator)) {
        setGpsPermState('unsupported');
        setGpsState({
          status: 'unavailable',
          addressStatus: 'idle',
          message: 'Browser atau perangkat tidak mendukung layanan GPS.',
        });
        if (notifyUser) {
          toast.warning('Perangkat atau browser tidak mendukung layanan GPS.');
        }
        return Promise.resolve(false);
      }

      setGpsState((prev) => ({
        ...prev,
        status: 'searching',
        message:
          prev.lat !== undefined
            ? 'Memperbarui koordinat & alamat GPS perangkat...'
            : 'Meminta izin & mengunci koordinat GPS perangkat...',
      }));

      return new Promise<boolean>((resolvePromise) => {
        let settled = false;
        const finish = (ok: boolean) => {
          if (!settled) {
            settled = true;
            resolvePromise(ok);
          }
        };

        const applyLockedPosition = (pos: GeolocationPosition, startContinuousWatch: boolean) => {
          if (!isMountedRef.current || gpsRequestIdRef.current !== currentReqId) {
            finish(false);
            return;
          }
          const lat = pos.coords.latitude;
          const lng = pos.coords.longitude;
          const accuracyMeters = pos.coords.accuracy;
          setGpsPermState('granted');
          setGpsState((prev) => ({
            ...prev,
            status: 'locked',
            lat,
            lng,
            accuracyMeters,
            message: `GPS terkunci (${lat.toFixed(6)}, ${lng.toFixed(6)} · ±${Math.round(accuracyMeters)} m)`,
          }));

          fetchReverseGeocode(lat, lng, startContinuousWatch);

          if (notifyUser && startContinuousWatch) {
            toast.success('Izin GPS aktif dan koordinat perangkat berhasil dikunci.');
          }
          finish(true);

          if (startContinuousWatch && gpsWatchIdRef.current === null) {
            gpsWatchIdRef.current = navigator.geolocation.watchPosition(
              (nextPos) => applyLockedPosition(nextPos, false),
              () => {
                // Keep already locked coordinates if a background watch tick transiently times out
              },
              {
                enableHighAccuracy: true,
                timeout: 12000,
                maximumAge: 15000,
              }
            );
          }
        };

        const handleFinalError = (err: GeolocationPositionError) => {
          if (!isMountedRef.current || gpsRequestIdRef.current !== currentReqId) {
            finish(false);
            return;
          }
          if (err.code === err.PERMISSION_DENIED) {
            const lowerMsg = (err.message || '').toLowerCase();
            const isPolicyBlocked =
              lowerMsg.includes('permissions policy') ||
              lowerMsg.includes('disabled in this document');
            setGpsPermState('denied');
            const deniedMsg = isPolicyBlocked
              ? 'Akses GPS dibatasi oleh kebijakan frame/browser. Pastikan izin Lokasi (GPS) diaktifkan lalu klik Izinkan & Kunci GPS.'
              : 'Izin lokasi GPS ditolak browser. Aktifkan izin Lokasi di ikon gembok/izin address bar browser lalu klik Coba Kunci Ulang.';
            setGpsState({
              status: 'denied',
              addressStatus: 'idle',
              message: deniedMsg,
            });
            if (notifyUser) {
              toast.warning('Izin lokasi GPS belum diberikan. Cek ikon gembok di address bar browser.');
            }
          } else {
            setGpsState((prev) =>
              prev.lat !== undefined
                ? { ...prev, status: 'locked' }
                : {
                    status: 'unavailable',
                    addressStatus: 'idle',
                    message:
                      'Sinyal GPS belum tertangkap. Pastikan layanan Lokasi (GPS) perangkat aktif lalu klik Coba Kunci Ulang.',
                  }
            );
            if (notifyUser) {
              toast.warning('Sinyal GPS belum tertangkap. Pastikan GPS perangkat aktif lalu coba ulang.');
            }
          }
          finish(false);
        };

        // Stage 1: High-accuracy GPS fix (synchronous call preserves user gesture)
        navigator.geolocation.getCurrentPosition(
          (pos) => applyLockedPosition(pos, true),
          (err) => {
            if (!isMountedRef.current || gpsRequestIdRef.current !== currentReqId) {
              finish(false);
              return;
            }
            // Stage 2: Graceful fallback to network location on indoor/desktop timeout
            if (err.code === err.TIMEOUT || err.code === err.POSITION_UNAVAILABLE) {
              navigator.geolocation.getCurrentPosition(
                (fallbackPos) => applyLockedPosition(fallbackPos, true),
                handleFinalError,
                {
                  enableHighAccuracy: false,
                  timeout: 10000,
                  maximumAge: 60000,
                }
              );
              return;
            }
            handleFinalError(err);
          },
          {
            enableHighAccuracy: true,
            timeout: 8000,
            maximumAge: 15000,
          }
        );
      });
    },
    [clearGpsWatch, fetchReverseGeocode, toast]
  );

  // Explicit user-gesture Camera permission probe for Step 1 of the checklist
  const requestCameraPermission = useCallback(
    async (notifyUser = true): Promise<boolean> => {
      if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
        setCameraPermState('unsupported');
        setCameraPermDetail(
          'Browser tidak mendukung akses kamera langsung (getUserMedia). Gunakan Chrome, Edge, atau Safari versi terbaru.'
        );
        if (notifyUser) {
          toast.error('Browser tidak mendukung akses kamera langsung.');
        }
        return false;
      }

      setCameraPermBusy(true);
      setCameraPermDetail('');
      try {
        let probeStream: MediaStream;
        try {
          probeStream = await navigator.mediaDevices.getUserMedia({
            video: { facingMode: { ideal: facingMode } },
            audio: false,
          });
        } catch (primaryErr) {
          const errName = primaryErr instanceof Error ? primaryErr.name : '';
          if (
            errName === 'OverconstrainedError' ||
            errName === 'ConstraintNotSatisfiedError' ||
            errName === 'NotFoundError'
          ) {
            probeStream = await navigator.mediaDevices.getUserMedia({ video: true, audio: false });
          } else {
            throw primaryErr;
          }
        }
        probeStream.getTracks().forEach((track) => track.stop());
        if (!isMountedRef.current) return false;
        setCameraPermState('granted');
        setCameraPermDetail('Kamera perangkat terhubung dan siap digunakan.');
        if (notifyUser) {
          toast.success('Izin kamera berhasil diaktifkan.');
        }
        return true;
      } catch (err) {
        if (!isMountedRef.current) return false;
        const errName = err instanceof Error ? err.name : '';
        const errMsg = err instanceof Error ? err.message.toLowerCase() : '';
        if (
          errName === 'NotAllowedError' ||
          errName === 'PermissionDeniedError' ||
          errName === 'SecurityError' ||
          errMsg.includes('permission') ||
          errMsg.includes('denied')
        ) {
          setCameraPermState('denied');
          setCameraPermDetail(
            'Izin kamera ditolak oleh browser. Klik ikon gembok/izin di sebelah URL browser → ubah Kamera ke Izinkan → klik Coba Ulang.'
          );
          if (notifyUser) {
            toast.error('Izin kamera ditolak browser. Aktifkan izin kamera pada address bar.');
          }
        } else if (errName === 'NotFoundError' || errName === 'DevicesNotFoundError') {
          setCameraPermState('denied');
          setCameraPermDetail(
            'Perangkat kamera tidak terdeteksi. Pastikan webcam/kamera aktif dan tidak dilepas.'
          );
          if (notifyUser) {
            toast.error('Perangkat kamera tidak ditemukan.');
          }
        } else {
          setCameraPermState('denied');
          setCameraPermDetail(
            'Kamera sedang digunakan aplikasi lain atau gagal dibuka. Tutup aplikasi lain lalu coba ulang.'
          );
          if (notifyUser) {
            toast.warning('Gagal membuka kamera. Pastikan tidak dipakai aplikasi lain.');
          }
        }
        return false;
      } finally {
        if (isMountedRef.current) {
          setCameraPermBusy(false);
        }
      }
    },
    [facingMode, toast]
  );

  // One-click helper to request both Camera and GPS permissions in sequence
  const handleGrantAllAndProceed = async () => {
    setGrantAllBusy(true);
    try {
      const camOk =
        cameraPermState === 'granted' ? true : await requestCameraPermission(false);
      const gpsOk =
        gpsPermState === 'granted' && gpsState.status === 'locked'
          ? true
          : await requestGpsLock(false);

      if (!isMountedRef.current) return;

      if (camOk && gpsOk) {
        toast.success('Izin Kamera & GPS aktif. Membuka Live Timestamp Kamera...');
        setModalPhase('camera');
      } else if (camOk) {
        toast.info('Kamera siap. Izin GPS dapat diaktifkan ulang atau lanjutkan ke kamera.');
      } else {
        toast.error('Izin kamera wajib diaktifkan sebelum membuka Live Timestamp Kamera.');
      }
    } finally {
      if (isMountedRef.current) {
        setGrantAllBusy(false);
      }
    }
  };

  // Query browser permission states on modal mount & subscribe to live changes
  useEffect(() => {
    isMountedRef.current = true;
    let camStatusObj: PermissionStatus | null = null;
    let geoStatusObj: PermissionStatus | null = null;

    const handleCamPermChange = () => {
      if (!isMountedRef.current || !camStatusObj) return;
      const mapped = mapBrowserPermissionState(camStatusObj.state);
      setCameraPermState(mapped);
      if (mapped === 'granted') {
        setCameraPermDetail('Kamera perangkat terhubung dan siap digunakan.');
      }
    };

    const handleGeoPermChange = () => {
      if (!isMountedRef.current || !geoStatusObj) return;
      const mapped = mapBrowserPermissionState(geoStatusObj.state);
      setGpsPermState(mapped);
      if (mapped === 'granted') {
        void requestGpsLock(false);
      }
    };

    const inspectInitialPermissions = async () => {
      const hasMedia = typeof navigator !== 'undefined' && Boolean(navigator.mediaDevices?.getUserMedia);
      const hasGeo = typeof navigator !== 'undefined' && 'geolocation' in navigator;

      let initialCam: DevicePermissionStepState = hasMedia ? 'prompt' : 'unsupported';
      let initialGeo: DevicePermissionStepState = hasGeo ? 'prompt' : 'unsupported';

      if (typeof navigator !== 'undefined' && navigator.permissions?.query) {
        if (hasMedia) {
          try {
            camStatusObj = await navigator.permissions.query({
              name: 'camera' as PermissionName,
            });
            initialCam = mapBrowserPermissionState(camStatusObj.state);
            camStatusObj.addEventListener('change', handleCamPermChange);
          } catch {
            // Safari / Firefox may not support querying 'camera' via Permissions API
            initialCam = 'prompt';
          }
        }

        if (hasGeo) {
          try {
            geoStatusObj = await navigator.permissions.query({
              name: 'geolocation' as PermissionName,
            });
            initialGeo = mapBrowserPermissionState(geoStatusObj.state);
            geoStatusObj.addEventListener('change', handleGeoPermChange);
          } catch {
            initialGeo = 'prompt';
          }
        }
      }

      if (!isMountedRef.current) return;

      setCameraPermState(initialCam);
      setGpsPermState(initialGeo);

      if (initialCam === 'granted') {
        setCameraPermDetail('Kamera perangkat sudah diizinkan oleh browser.');
      }

      const evaluated = evaluateDevicePermissionsChecklist(initialCam, initialGeo);
      if (initialGeo === 'granted') {
        void requestGpsLock(false);
      }

      // Auto-skip checklist only when BOTH Camera & GPS are already granted
      if (evaluated.recommendedPhase === 'camera') {
        setModalPhase('camera');
      } else {
        setModalPhase('checklist');
      }
    };

    void inspectInitialPermissions();

    return () => {
      isMountedRef.current = false;
      clearGpsWatch();
      stopCameraTracks();
      if (camStatusObj) {
        camStatusObj.removeEventListener('change', handleCamPermChange);
      }
      if (geoStatusObj) {
        geoStatusObj.removeEventListener('change', handleGeoPermChange);
      }
    };
  }, [clearGpsWatch, requestGpsLock, stopCameraTracks]);

  // Start / restart live camera stream ONLY when in 'camera' phase and not previewing a capture
  useEffect(() => {
    if (modalPhase !== 'camera' || capturedPreview) {
      stopCameraTracks();
      return;
    }

    let cancelled = false;

    const startCamera = async () => {
      stopCameraTracks();
      setCameraStatus('initializing');
      setCameraError('');

      if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
        setCameraStatus('error');
        setCameraPermState('unsupported');
        setCameraError(
          'Browser tidak mendukung akses kamera langsung (getUserMedia). Gunakan Chrome, Edge, atau Safari versi terbaru.'
        );
        return;
      }

      let stream: MediaStream;
      try {
        try {
          stream = await navigator.mediaDevices.getUserMedia({
            video: {
              facingMode: { ideal: facingMode },
              width: { ideal: 1280 },
              height: { ideal: 720 },
            },
            audio: false,
          });
        } catch (primaryErr) {
          const errName = primaryErr instanceof Error ? primaryErr.name : '';
          if (
            errName === 'OverconstrainedError' ||
            errName === 'ConstraintNotSatisfiedError' ||
            errName === 'NotFoundError'
          ) {
            stream = await navigator.mediaDevices.getUserMedia({
              video: true,
              audio: false,
            });
          } else {
            throw primaryErr;
          }
        }
      } catch (err) {
        if (cancelled) return;
        setCameraStatus('error');
        const errName = err instanceof Error ? err.name : '';
        const errMsg = err instanceof Error ? err.message.toLowerCase() : '';
        if (
          errName === 'NotAllowedError' ||
          errName === 'PermissionDeniedError' ||
          errName === 'SecurityError' ||
          errMsg.includes('permission') ||
          errMsg.includes('denied')
        ) {
          setCameraPermState('denied');
          setCameraError(
            'Izin kamera ditolak oleh browser. Aktifkan izin kamera pada address bar lalu klik Coba Hubungkan Kamera Ulang.'
          );
        } else if (errName === 'NotFoundError' || errName === 'DevicesNotFoundError') {
          setCameraError(
            'Perangkat kamera tidak ditemukan. Pastikan kamera/webcam terpasang lalu klik Coba Hubungkan Kamera Ulang.'
          );
        } else {
          setCameraError(
            'Kamera sedang digunakan aplikasi lain atau gagal dibuka. Tutup aplikasi lain lalu coba ulang.'
          );
        }
        return;
      }

      if (cancelled) {
        stream.getTracks().forEach((track) => track.stop());
        return;
      }

      streamRef.current = stream;
      const video = videoRef.current;
      if (video) {
        video.srcObject = stream;
        await video.play().catch(() => undefined);
      }
      if (!cancelled) {
        setCameraPermState('granted');
        setCameraStatus('ready');
      }
    };

    void startCamera();

    return () => {
      cancelled = true;
      stopCameraTracks();
    };
  }, [modalPhase, facingMode, cameraRestartNonce, capturedPreview, stopCameraTracks]);

  const liveStamp = useMemo(() => formatTimestampCameraLabel(nowTick), [nowTick]);
  const resolvedGpsStatus: ActivityGpsStatus =
    gpsState.status === 'searching' || gpsState.status === 'idle'
      ? 'unavailable'
      : gpsState.status;
  const liveGpsText = useMemo(
    () =>
      gpsState.status === 'searching'
        ? 'Mengunci koordinat GPS...'
        : formatGpsCoordinateText(
            gpsState.lat,
            gpsState.lng,
            gpsState.accuracyMeters,
            resolvedGpsStatus
          ),
    [gpsState, resolvedGpsStatus]
  );

  const handleCapturePhoto = () => {
    const video = videoRef.current;
    const canvas = canvasRef.current;
    if (!video || !canvas || cameraStatus !== 'ready') return;

    const captureTime = new Date();
    const captureLabel = formatTimestampCameraLabel(captureTime);
    const effectiveGpsStatus: ActivityGpsStatus =
      gpsState.status === 'locked'
        ? 'locked'
        : gpsState.status === 'denied'
          ? 'denied'
          : 'unavailable';

    const dataUrl = captureWatermarkedActivityPhoto({
      video,
      canvas,
      mirrorHorizontal: facingMode === 'user',
      overlayInput: {
        capturedAtDisplay: captureLabel.display,
        employeeName: employee.fullName,
        employeeCode: employee.employeeCode,
        employmentType: employee.employmentType,
        targetEntityName: targetEntityName || employee.entityName,
        targetBranchName: targetBranchName || employee.placementName || 'Lokasi Kerja',
        gpsLat: gpsState.lat,
        gpsLng: gpsState.lng,
        gpsAccuracyMeters: gpsState.accuracyMeters,
        gpsAddress: gpsState.address,
        gpsStatus: effectiveGpsStatus,
      },
    });

    if (!dataUrl) {
      setCameraError('Frame kamera belum siap dibaca. Tunggu sebentar lalu jepret ulang.');
      return;
    }

    const compactTs = `${captureTime.getFullYear()}${String(captureTime.getMonth() + 1).padStart(
      2,
      '0'
    )}${String(captureTime.getDate()).padStart(2, '0')}-${String(captureTime.getHours()).padStart(
      2,
      '0'
    )}${String(captureTime.getMinutes()).padStart(2, '0')}${String(
      captureTime.getSeconds()
    ).padStart(2, '0')}`;

    setCapturedPreview({
      fileName: `cam-${employee.employeeCode.toLowerCase()}-${compactTs}.jpg`,
      dataUrl,
      capturedAt: captureLabel.display,
      capturedAtIso: captureLabel.iso,
      gpsLat: gpsState.lat,
      gpsLng: gpsState.lng,
      gpsAccuracyMeters: gpsState.accuracyMeters,
      gpsAddress: gpsState.address,
      gpsStatus: effectiveGpsStatus,
    });
  };

  const handleRetake = () => {
    setCapturedPreview(null);
    setCameraRestartNonce((n) => n + 1);
  };

  const handleConfirm = () => {
    if (!capturedPreview) return;
    stopCameraTracks();
    onConfirmCapture(capturedPreview);
  };

  const camBadge = getPermissionBadgeMeta(cameraPermState, cameraPermBusy);
  const gpsBadge = getPermissionBadgeMeta(gpsPermState, gpsState.status === 'searching');

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#172033]/70 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="activity-camera-modal-title"
    >
      <div className="bg-white border border-[#E2E8F0] rounded-[6px] w-full max-w-2xl max-h-[92vh] flex flex-col overflow-hidden shadow-xl">
        {/* Header */}
        <div className="px-5 py-3.5 bg-[#102B69] text-white flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <Camera className="w-5 h-5 text-[#FF7A1A] shrink-0" aria-hidden="true" />
            <div className="min-w-0">
              <h2 id="activity-camera-modal-title" className="text-sm font-bold truncate">
                {modalPhase === 'checklist'
                  ? 'Persiapan Izin Perangkat (Kamera & GPS)'
                  : 'Live Timestamp Kamera & Koordinat GPS'}
              </h2>
              <p className="text-[11px] text-[#EAF2FF]/80 truncate">
                {employee.fullName} ({employee.employeeCode}) · {targetEntityName || employee.entityName}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {modalPhase === 'camera' && !capturedPreview && (
              <button
                type="button"
                data-testid="open-permissions-checklist-btn"
                onClick={() => setModalPhase('checklist')}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-[11px] font-semibold text-white bg-white/10 hover:bg-white/20 border border-white/20 rounded-[4px] cursor-pointer"
              >
                <ShieldCheck className="w-3.5 h-3.5 text-[#86EFAC]" aria-hidden="true" />
                <span className="tabular-nums">
                  Izin ({permissionsSummary.readyCount}/{permissionsSummary.totalCount})
                </span>
              </button>
            )}

            <button
              type="button"
              onClick={() => {
                stopCameraTracks();
                onClose();
              }}
              aria-label="Tutup live timestamp kamera"
              className="p-1.5 text-white/80 hover:text-white bg-white/10 hover:bg-white/20 rounded-[4px] cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Body */}
        {modalPhase === 'checklist' ? (
          <div
            data-testid="device-permissions-checklist"
            className="p-5 overflow-y-auto space-y-4"
          >
            {/* Progress Header Banner */}
            <div
              className={`p-4 rounded-[6px] border flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                permissionsSummary.allGranted
                  ? 'bg-[#F0FDF4] border-[#BBF7D0]'
                  : 'bg-[#F5F7FA] border-[#E2E8F0]'
              }`}
            >
              <div className="flex items-start gap-2.5">
                <ShieldCheck
                  className={`w-5 h-5 shrink-0 mt-0.5 ${
                    permissionsSummary.allGranted ? 'text-[#16A36A]' : 'text-[#1468E8]'
                  }`}
                  aria-hidden="true"
                />
                <div className="space-y-0.5">
                  <h3 className="text-xs font-bold text-[#102B69]">
                    {permissionsSummary.allGranted
                      ? 'Semua Izin Perangkat Aktif (2/2 Siap)'
                      : 'Aktifkan 2 Izin Perangkat Sebelum Mengambil Foto'}
                  </h3>
                  <p className="text-[11px] text-[#64748B] leading-relaxed">
                    {permissionsSummary.allGranted
                      ? 'Kamera langsung dan lokasi GPS sudah diizinkan. Anda bisa langsung melanjutkan ke Live Kamera.'
                      : 'PEVORA memerlukan akses Kamera untuk foto langsung serta GPS agar watermark waktu, koordinat, dan alamat jalan tercatat otomatis.'}
                  </p>
                </div>
              </div>

              <div className="shrink-0 text-right">
                <span
                  data-testid="permissions-ready-counter"
                  className={`inline-block px-2.5 py-1 text-xs font-bold rounded-[4px] border tabular-nums ${
                    permissionsSummary.allGranted
                      ? 'bg-white text-[#16A36A] border-[#BBF7D0]'
                      : 'bg-white text-[#102B69] border-[#CBD5E1]'
                  }`}
                >
                  {permissionsSummary.readyCount} / {permissionsSummary.totalCount} Aktif
                </span>
              </div>
            </div>

            {/* Step 1: Camera Permission Card */}
            <div
              data-testid="permission-card-camera"
              data-permission-state={cameraPermState}
              className={`p-4 rounded-[6px] border transition-colors ${
                cameraPermState === 'granted'
                  ? 'bg-[#F0FDF4]/60 border-[#BBF7D0]'
                  : cameraPermState === 'denied'
                    ? 'bg-[#FEF2F2]/60 border-[#FECACA]'
                    : 'bg-white border-[#E2E8F0]'
              }`}
            >
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-start gap-3 min-w-0">
                  <div
                    className={`w-9 h-9 rounded-[6px] flex items-center justify-center shrink-0 border ${
                      cameraPermState === 'granted'
                        ? 'bg-[#F0FDF4] text-[#16A36A] border-[#BBF7D0]'
                        : cameraPermState === 'denied'
                          ? 'bg-[#FEF2F2] text-[#DC3545] border-[#FECACA]'
                          : 'bg-[#EAF2FF] text-[#1468E8] border-[#C9DDFB]'
                    }`}
                  >
                    {cameraPermState === 'granted' ? (
                      <CheckCircle2 className="w-5 h-5" aria-hidden="true" />
                    ) : (
                      <Camera className="w-5 h-5" aria-hidden="true" />
                    )}
                  </div>
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-[11px] font-bold text-[#64748B] uppercase tracking-wider">
                        Langkah 1
                      </span>
                      <h4 className="text-sm font-bold text-[#102B69]">Akses Kamera Langsung</h4>
                      <span
                        className={`px-2 py-0.5 text-[10px] font-bold rounded-[3px] border ${camBadge.badgeClass}`}
                      >
                        {camBadge.label}
                      </span>
                    </div>
                    <p className="text-xs text-[#475569] leading-relaxed">
                      Wajib diaktifkan untuk mengambil bukti foto kegiatan secara real-time tanpa
                      unggah dari galeri.
                    </p>
                    {cameraPermDetail && (
                      <p
                        className={`text-[11px] leading-snug font-medium ${
                          cameraPermState === 'denied' ? 'text-[#DC3545]' : 'text-[#16A36A]'
                        }`}
                      >
                        {cameraPermDetail}
                      </p>
                    )}
                  </div>
                </div>

                <div className="shrink-0">
                  {cameraPermState === 'granted' ? (
                    <span className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold text-[#16A36A] bg-white border border-[#BBF7D0] rounded-[4px]">
                      <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Siap</span>
                    </span>
                  ) : (
                    <button
                      type="button"
                      data-testid="grant-camera-permission-btn"
                      disabled={cameraPermBusy || cameraPermState === 'unsupported'}
                      onClick={() => void requestCameraPermission(true)}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold text-white bg-[#1468E8] hover:bg-[#102B69] disabled:bg-[#94A3B8] disabled:cursor-not-allowed rounded-[4px] whitespace-nowrap cursor-pointer transition-colors"
                    >
                      <Camera className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>
                        {cameraPermBusy
                          ? 'Meminta Izin...'
                          : cameraPermState === 'denied'
                            ? 'Coba Ulang Kamera'
                            : 'Izinkan Kamera'}
                      </span>
                    </button>
                  )}
                </div>
              </div>
            </div>

            {/* Step 2: GPS Location Permission Card */}
            <div
              data-testid="permission-card-gps"
              data-permission-state={gpsPermState}
              className={`p-4 rounded-[6px] border transition-colors ${
                gpsPermState === 'granted' && gpsState.status === 'locked'
                  ? 'bg-[#F0FDF4]/60 border-[#BBF7D0]'
                  : gpsPermState === 'denied'
                    ? 'bg-[#FFF8EB]/80 border-[#FDE68A]'
                    : 'bg-white border-[#E2E8F0]'
              }`}
            >
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-start gap-3 min-w-0">
                  <div
                    className={`w-9 h-9 rounded-[6px] flex items-center justify-center shrink-0 border ${
                      gpsPermState === 'granted'
                        ? 'bg-[#F0FDF4] text-[#16A36A] border-[#BBF7D0]'
                        : gpsPermState === 'denied'
                          ? 'bg-[#FFF8EB] text-[#B87D00] border-[#FDE68A]'
                          : 'bg-[#EAF2FF] text-[#1468E8] border-[#C9DDFB]'
                    }`}
                  >
                    {gpsPermState === 'granted' && gpsState.status === 'locked' ? (
                      <CheckCircle2 className="w-5 h-5" aria-hidden="true" />
                    ) : (
                      <MapPin className="w-5 h-5" aria-hidden="true" />
                    )}
                  </div>
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-[11px] font-bold text-[#64748B] uppercase tracking-wider">
                        Langkah 2
                      </span>
                      <h4 className="text-sm font-bold text-[#102B69]">
                        Akses Lokasi GPS &amp; Alamat
                      </h4>
                      <span
                        className={`px-2 py-0.5 text-[10px] font-bold rounded-[3px] border ${gpsBadge.badgeClass}`}
                      >
                        {gpsState.status === 'locked' ? 'GPS Terkunci' : gpsBadge.label}
                      </span>
                    </div>
                    <p className="text-xs text-[#475569] leading-relaxed">
                      Mengunci koordinat lintang/bujur serta mengambil nama jalan dan kota secara
                      otomatis pada watermark foto.
                    </p>
                    <p
                      className={`text-[11px] leading-snug font-medium ${
                        gpsState.status === 'locked'
                          ? 'text-[#16A36A] tabular-nums'
                          : gpsState.status === 'denied'
                            ? 'text-[#B87D00]'
                            : 'text-[#64748B]'
                      }`}
                    >
                      {gpsState.message}
                    </p>
                    {gpsState.status === 'locked' && gpsState.address && (
                      <p className="text-[11px] font-semibold text-[#102B69] leading-snug">
                        Alamat terdeteksi: {gpsState.address}
                      </p>
                    )}
                  </div>
                </div>

                <div className="shrink-0">
                  <button
                    type="button"
                    data-testid="grant-gps-permission-btn"
                    disabled={gpsState.status === 'searching' || gpsPermState === 'unsupported'}
                    onClick={() => void requestGpsLock(true)}
                    className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold rounded-[4px] whitespace-nowrap cursor-pointer transition-colors disabled:opacity-60 disabled:cursor-not-allowed ${
                      gpsState.status === 'locked'
                        ? 'text-[#102B69] bg-white hover:bg-[#F5F7FA] border border-[#CBD5E1]'
                        : 'text-white bg-[#102B69] hover:bg-[#1468E8]'
                    }`}
                  >
                    {gpsState.status === 'searching' ? (
                      <RefreshCw className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                    ) : (
                      <Navigation className="w-3.5 h-3.5" aria-hidden="true" />
                    )}
                    <span>
                      {gpsState.status === 'searching'
                        ? 'Mengunci GPS...'
                        : gpsState.status === 'locked'
                          ? 'Perbarui GPS'
                          : gpsState.status === 'denied'
                            ? 'Coba Kunci Ulang'
                            : 'Izinkan & Kunci GPS'}
                    </span>
                  </button>
                </div>
              </div>
            </div>

            {/* Browser Lock-Icon Recovery Hint when blocked */}
            {permissionsSummary.hasBlockedPermission && (
              <div className="px-3.5 py-2.5 bg-[#F8FAFC] border border-[#E2E8F0] rounded-[4px] flex items-start gap-2.5 text-[11px] text-[#475569]">
                <Lock className="w-4 h-4 text-[#102B69] shrink-0 mt-0.5" aria-hidden="true" />
                <p className="leading-relaxed">
                  <strong className="text-[#102B69]">Tips jika izin diblokir browser:</strong> Klik
                  ikon gembok atau pengaturan situs di sebelah kiri alamat URL browser Anda, ubah
                  izin <strong>Kamera</strong> dan <strong>Lokasi</strong> menjadi{' '}
                  <strong>Izinkan (Allow)</strong>, lalu klik tombol coba ulang di atas.
                </p>
              </div>
            )}

            {/* Checklist Footer Actions */}
            <div className="pt-3 border-t border-[#E2E8F0] flex flex-wrap items-center justify-between gap-2.5">
              <button
                type="button"
                onClick={() => {
                  stopCameraTracks();
                  onClose();
                }}
                className="px-3.5 py-2 text-xs font-semibold text-[#64748B] hover:text-[#172033] border border-[#E2E8F0] rounded-[4px] cursor-pointer"
              >
                Batal
              </button>

              <div className="flex flex-wrap items-center gap-2 ml-auto">
                {!permissionsSummary.allGranted && (
                  <button
                    type="button"
                    data-testid="grant-all-permissions-btn"
                    disabled={grantAllBusy || cameraPermState === 'unsupported'}
                    onClick={() => void handleGrantAllAndProceed()}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold text-[#102B69] bg-[#EAF2FF] hover:bg-[#DCE9FF] border border-[#C9DDFB] disabled:opacity-50 disabled:cursor-not-allowed rounded-[4px] cursor-pointer transition-colors"
                  >
                    <ShieldCheck className="w-3.5 h-3.5 text-[#1468E8]" aria-hidden="true" />
                    <span>
                      {grantAllBusy ? 'Meminta Izin...' : 'Izinkan Semua & Buka Kamera'}
                    </span>
                  </button>
                )}

                <button
                  type="button"
                  data-testid="proceed-to-camera-btn"
                  disabled={!permissionsSummary.canProceedToCamera}
                  onClick={() => {
                    if (gpsState.status === 'idle' && gpsPermState !== 'denied') {
                      void requestGpsLock(false);
                    }
                    setModalPhase('camera');
                  }}
                  className={`inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold text-white rounded-[4px] transition-colors disabled:bg-[#94A3B8] disabled:cursor-not-allowed cursor-pointer ${
                    permissionsSummary.allGranted
                      ? 'bg-[#16A36A] hover:bg-[#128557]'
                      : 'bg-[#1468E8] hover:bg-[#102B69]'
                  }`}
                >
                  <span>
                    {permissionsSummary.allGranted
                      ? 'Lanjut ke Live Kamera'
                      : permissionsSummary.canProceedToCamera
                        ? 'Lanjut ke Kamera (Tanpa GPS)'
                        : 'Aktifkan Kamera Dulu'}
                  </span>
                  <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
              </div>
            </div>
          </div>
        ) : (
          <div className="p-5 overflow-y-auto space-y-4">
            {/* GPS Status Bar */}
            <div
              data-testid="live-camera-gps-status"
              className={`px-3.5 py-2.5 rounded-[4px] border text-xs flex flex-wrap items-center justify-between gap-2 ${
                gpsState.status === 'locked'
                  ? 'bg-[#F0FDF4] border-[#BBF7D0] text-[#16A36A]'
                  : gpsState.status === 'denied'
                    ? 'bg-[#FFF8EB] border-[#FDE68A] text-[#B87D00]'
                    : 'bg-[#EAF2FF] border-[#C9DDFB] text-[#102B69]'
              }`}
            >
              <div className="flex items-start gap-2 font-semibold min-w-0 flex-1">
                <MapPin className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
                <div className="min-w-0 space-y-1">
                  <span className="block leading-snug">{gpsState.message}</span>
                  {gpsState.status === 'locked' && (
                    <p
                      data-testid="live-camera-gps-address"
                      className="text-[11px] font-medium text-[#172033] leading-snug"
                    >
                      {gpsState.addressStatus === 'loading' && !gpsState.address
                        ? 'Mengambil nama jalan & alamat lokasi...'
                        : gpsState.address
                          ? `Alamat: ${gpsState.address}`
                          : 'Alamat jalan belum terbaca (koordinat GPS tetap terkunci).'}
                    </p>
                  )}
                  {gpsState.status === 'locked' &&
                    typeof gpsState.lat === 'number' &&
                    typeof gpsState.lng === 'number' && (
                      <a
                        href={buildGoogleMapsUrl(gpsState.lat, gpsState.lng)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-[11px] font-bold text-[#1468E8] hover:underline"
                      >
                        <ExternalLink className="w-3 h-3" aria-hidden="true" />
                        <span>Cek Titik di Google Maps</span>
                      </a>
                    )}
                </div>
              </div>
              <button
                type="button"
                data-testid="request-gps-permission-btn"
                onClick={() => void requestGpsLock(true)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-[11px] font-bold rounded-[4px] whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                  gpsState.status === 'denied' ||
                  gpsState.status === 'unavailable' ||
                  gpsState.status === 'idle'
                    ? 'bg-[#102B69] hover:bg-[#1468E8] text-white border border-[#102B69]'
                    : 'bg-white/90 hover:bg-white border border-current/20'
                }`}
              >
                {gpsState.status === 'denied' ||
                gpsState.status === 'unavailable' ||
                gpsState.status === 'idle' ? (
                  <Navigation className="w-3 h-3" aria-hidden="true" />
                ) : (
                  <RefreshCw
                    className={`w-3 h-3 ${gpsState.status === 'searching' ? 'animate-spin' : ''}`}
                    aria-hidden="true"
                  />
                )}
                <span>
                  {gpsState.status === 'denied' || gpsState.status === 'idle'
                    ? 'Izinkan & Kunci GPS'
                    : gpsState.status === 'unavailable'
                      ? 'Coba Kunci GPS'
                      : gpsState.status === 'searching'
                        ? 'Mengunci GPS...'
                        : 'Perbarui GPS'}
                </span>
              </button>
            </div>

            {/* Camera Viewfinder / Captured Preview */}
            <div className="relative bg-[#0B1736] border border-[#E2E8F0] rounded-[6px] overflow-hidden aspect-[4/3] flex items-center justify-center">
              {capturedPreview ? (
                <img
                  src={capturedPreview.dataUrl}
                  alt="Hasil foto timestamp kamera"
                  data-testid="captured-timestamp-photo-preview"
                  className="w-full h-full object-contain bg-[#0B1736]"
                />
              ) : (
                <>
                  <video
                    ref={videoRef}
                    autoPlay
                    playsInline
                    muted
                    data-testid="live-activity-camera-video"
                    className={`w-full h-full object-cover ${
                      facingMode === 'user' ? 'scale-x-[-1]' : ''
                    } ${cameraStatus === 'ready' ? 'opacity-100' : 'opacity-0 pointer-events-none'}`}
                  />

                  {/* Live Timestamp & GPS HUD Overlay */}
                  {cameraStatus === 'ready' && (
                    <div
                      data-testid="live-camera-overlay"
                      className="pointer-events-none absolute inset-0 flex flex-col justify-between"
                    >
                      <div className="p-3 flex items-start justify-between gap-2">
                        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-[#102B69]/85 border border-[#FF7A1A] rounded-[4px] text-[10px] font-bold tracking-wide text-white uppercase">
                          <span className="w-2 h-2 rounded-full bg-[#FF7A1A]" />
                          LIVE KAMERA · TIMESTAMP &amp; GPS
                        </span>
                        <span className="px-2 py-1 bg-[#0B1736]/80 rounded-[4px] text-[10px] font-semibold text-[#EAF2FF]">
                          Kamera {facingMode === 'environment' ? 'Belakang' : 'Depan'}
                        </span>
                      </div>

                      <div className="bg-[#0B1736]/80 border-t-2 border-[#FF7A1A] px-3.5 py-2.5 text-[11px] font-mono leading-snug space-y-0.5">
                        <p className="font-bold text-[#FDE68A] tabular-nums">
                          LIVE TIMESTAMP: {liveStamp.display}
                        </p>
                        <p
                          className={`font-bold tabular-nums ${
                            gpsState.status === 'locked'
                              ? 'text-[#86EFAC]'
                              : gpsState.status === 'denied'
                                ? 'text-[#FCD34D]'
                                : 'text-[#93C5FD]'
                          }`}
                        >
                          GPS: {liveGpsText}
                        </p>
                        {(gpsState.address || gpsState.addressStatus === 'loading') && (
                          <p className="font-semibold text-[#BAE6FD] line-clamp-2">
                            ALAMAT:{' '}
                            {gpsState.address || 'Mengambil alamat lokasi...'}
                          </p>
                        )}
                        <p className="text-white truncate">
                          {employee.fullName} ({employee.employeeCode}) ·{' '}
                          {employee.employmentType === 'Internal' ? 'Internal' : 'Eksternal'}
                        </p>
                        <p className="text-[#CBD5E1] truncate">
                          {targetEntityName || employee.entityName} ·{' '}
                          {targetBranchName || employee.placementName || 'Lokasi Kerja'}
                        </p>
                      </div>
                    </div>
                  )}

                  {cameraStatus === 'initializing' && (
                    <div className="absolute inset-0 flex flex-col items-center justify-center p-6 text-center text-white space-y-2 bg-[#0B1736]">
                      <Camera className="w-8 h-8 text-[#1468E8]" aria-hidden="true" />
                      <p className="text-sm font-bold">Mengaktifkan Live Kamera...</p>
                      <p className="text-xs text-[#EAF2FF]/75">
                        Mohon izinkan akses kamera pada peramban Anda.
                      </p>
                    </div>
                  )}

                  {cameraStatus === 'error' && (
                    <div className="absolute inset-0 flex flex-col items-center justify-center p-6 text-center text-white space-y-3 bg-[#0B1736]">
                      <AlertCircle className="w-9 h-9 text-[#FF7A1A]" aria-hidden="true" />
                      <p className="text-sm font-bold">Kamera Live Wajib Aktif</p>
                      <p className="text-xs text-[#EAF2FF]/85 max-w-md leading-relaxed">
                        {cameraError}
                      </p>
                      <div className="flex flex-wrap items-center justify-center gap-2">
                        <button
                          type="button"
                          onClick={() => setModalPhase('checklist')}
                          className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-white/15 hover:bg-white/25 border border-white/25 rounded-[4px] cursor-pointer"
                        >
                          <ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Cek Checklist Izin</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setCameraRestartNonce((n) => n + 1)}
                          className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#1468E8] hover:bg-[#0E56C5] rounded-[4px] cursor-pointer"
                        >
                          <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Coba Hubungkan Kamera Ulang</span>
                        </button>
                      </div>
                    </div>
                  )}
                </>
              )}
              <canvas ref={canvasRef} className="hidden" />
            </div>

            {/* Action Footer */}
            <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
              {capturedPreview ? (
                <>
                  <div className="text-[11px] text-[#16A36A] font-semibold flex items-center gap-1.5">
                    <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span>
                      Foto &amp; watermark timestamp siap digunakan ({capturedPreview.capturedAt})
                    </span>
                  </div>
                  <div className="flex items-center gap-2 ml-auto">
                    <button
                      type="button"
                      data-testid="retake-activity-photo"
                      onClick={handleRetake}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-[#102B69] bg-[#F5F7FA] hover:bg-[#EAF2FF] border border-[#E2E8F0] rounded-[4px] cursor-pointer"
                    >
                      <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Jepret Ulang</span>
                    </button>
                    <button
                      type="button"
                      data-testid="confirm-activity-photo"
                      onClick={handleConfirm}
                      className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold text-white bg-[#16A36A] hover:bg-[#128557] rounded-[4px] cursor-pointer"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Gunakan Foto Ini</span>
                    </button>
                  </div>
                </>
              ) : (
                <>
                  <button
                    type="button"
                    onClick={() =>
                      setFacingMode((prev) => (prev === 'environment' ? 'user' : 'environment'))
                    }
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-[#102B69] bg-[#F5F7FA] hover:bg-[#EAF2FF] border border-[#E2E8F0] rounded-[4px] cursor-pointer"
                  >
                    <SwitchCamera className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>
                      Ganti ke Kamera {facingMode === 'environment' ? 'Depan' : 'Belakang'}
                    </span>
                  </button>

                  <div className="flex items-center gap-2 ml-auto">
                    <button
                      type="button"
                      onClick={() => {
                        stopCameraTracks();
                        onClose();
                      }}
                      className="px-3.5 py-2 text-xs font-semibold text-[#64748B] hover:text-[#172033] border border-[#E2E8F0] rounded-[4px] cursor-pointer"
                    >
                      Batal
                    </button>
                    <button
                      type="button"
                      data-testid="capture-timestamp-photo"
                      disabled={cameraStatus !== 'ready'}
                      onClick={handleCapturePhoto}
                      className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold text-white bg-[#1468E8] hover:bg-[#102B69] disabled:bg-[#94A3B8] disabled:cursor-not-allowed rounded-[4px] cursor-pointer"
                    >
                      <Camera className="w-4 h-4" aria-hidden="true" />
                      <span>Ambil Foto Timestamp</span>
                    </button>
                  </div>
                </>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
