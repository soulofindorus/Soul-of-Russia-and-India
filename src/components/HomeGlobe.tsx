import React, { useEffect, useRef, useState } from 'react';
import { Globe2 } from 'lucide-react';
import type { Region } from '../types';
import { mountGlobe, type GlobeHandle } from '../utils/globeMap';

interface HomeGlobeProps {
  regions: Region[];
  onSelectRegion: (regionId: string) => void;
  fallbackLabel: string;
}

/**
 * The spinning globe on the home page. It loads only when scrolled near, and if the
 * device cannot draw 3D maps (no WebGL) or the map service is unreachable, it shows a
 * calm illustrated stand-in instead of an empty box.
 */
export const HomeGlobe: React.FC<HomeGlobeProps> = ({ regions, onSelectRegion, fallbackLabel }) => {
  const wrapperRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<HTMLDivElement>(null);
  const handleRef = useRef<GlobeHandle | null>(null);
  const selectRef = useRef(onSelectRegion);
  selectRef.current = onSelectRegion;
  const [status, setStatus] = useState<'waiting' | 'loading' | 'ready' | 'failed'>('waiting');

  useEffect(() => {
    const wrapper = wrapperRef.current;
    if (!wrapper) return;
    let cancelled = false;

    const start = () => {
      if (!mapRef.current || handleRef.current) return;
      setStatus('loading');
      const pins = regions
        .filter((r) => typeof r.lat === 'number' && typeof r.lng === 'number')
        .map((r) => ({ id: r.id, name: r.name, country: r.country, lat: r.lat as number, lng: r.lng as number }));
      mountGlobe(mapRef.current, { pins, style: 'atlas', onSelectPin: (id) => selectRef.current(id) })
        .then((handle) => {
          if (cancelled) {
            handle.destroy();
            return;
          }
          handleRef.current = handle;
          setStatus('ready');
        })
        .catch(() => {
          if (!cancelled) setStatus('failed');
        });
    };

    if (!('IntersectionObserver' in window)) {
      start();
    } else {
      const observer = new IntersectionObserver(
        (entries) => {
          if (entries.some((e) => e.isIntersecting)) {
            observer.disconnect();
            start();
          }
        },
        { rootMargin: '200px 0px' }
      );
      observer.observe(wrapper);
      return () => {
        cancelled = true;
        observer.disconnect();
        handleRef.current?.destroy();
        handleRef.current = null;
      };
    }

    return () => {
      cancelled = true;
      handleRef.current?.destroy();
      handleRef.current = null;
    };
    // The globe is built once; region edits by the admin show after a reload.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div ref={wrapperRef} className="relative mx-auto aspect-square w-full max-w-[540px]">
      {/* Soft golden halo behind the globe */}
      <div
        className="absolute inset-[6%] rounded-full pointer-events-none"
        style={{
          background: 'radial-gradient(circle, rgba(180,140,80,0.30) 0%, rgba(180,140,80,0.10) 55%, transparent 72%)',
          filter: 'blur(18px)',
        }}
        aria-hidden="true"
      />

      <div
        ref={mapRef}
        className={`absolute inset-0 transition-opacity duration-700 ${status === 'ready' ? 'opacity-100' : 'opacity-0'}`}
        role="region"
        aria-label="Interactive globe of Russia and India"
      />

      {status !== 'ready' && (
        <div className="absolute inset-[10%] flex flex-col items-center justify-center rounded-full border border-[#7a5a2e]/40 bg-[radial-gradient(circle_at_35%_30%,#f6ead0,#e8d3a4_60%,#c9ae7a)] text-center shadow-[0_0_50px_rgba(122,90,46,0.25)]">
          <Globe2 className={`h-14 w-14 text-[#7a5a2e] ${status === 'loading' ? 'animate-spin [animation-duration:6s]' : ''}`} />
          <p className="mt-3 px-8 text-sm font-semibold text-[#5c4326]">{fallbackLabel}</p>
        </div>
      )}
    </div>
  );
};
