'use client';

import { useEffect, useRef, useState } from 'react';
import { Minus, Plus, RotateCcw } from 'lucide-react';

type GlobeMarket = {
  id: string;
  country: string;
  proxySymbol: string;
  lat: number;
  lon: number;
};

type MarketGlobeProps = {
  markets: GlobeMarket[];
  selectedId: string;
  rotation: number;
  onSelect: (id: string) => void;
};

declare global {
  interface Window {
    am5?: any;
    am5map?: any;
    am5geodata_worldLow?: any;
  }
}

const isoToMarket: Record<string, string> = {
  US: 'usa',
  CA: 'canada',
  BR: 'brazil',
  GB: 'uk',
  DE: 'germany',
  IN: 'india',
  JP: 'japan',
  HK: 'hong-kong',
  AU: 'australia',
  ZA: 'south-africa',
};

const marketToIso = Object.fromEntries(
  Object.entries(isoToMarket).map(([iso, market]) => [market, iso]),
);

const HOME_GLOBE_ZOOM = 0.90;
const MIN_GLOBE_ZOOM = 0.78;
const MAX_GLOBE_ZOOM = 2.20;

export function MarketGlobe({ markets, selectedId, rotation, onSelect }: MarketGlobeProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const chartRef = useRef<any>(null);
  const polygonSeriesRef = useRef<any>(null);
  const activePolygonRef = useRef<any>(null);
  const onSelectRef = useRef(onSelect);
  const [ready, setReady] = useState(false);
  const [loadFailed, setLoadFailed] = useState(false);

  onSelectRef.current = onSelect;

  useEffect(() => {
    let root: any;
    let retryTimer: ReturnType<typeof setTimeout> | undefined;
    let cancelled = false;
    let attempts = 0;

    const initialise = () => {
      const { am5, am5map, am5geodata_worldLow: worldLow } = window;
      if (!am5 || !am5map || !worldLow || !containerRef.current) {
        attempts += 1;
        if (attempts < 300 && !cancelled) retryTimer = setTimeout(initialise, 50);
        else if (!cancelled) setLoadFailed(true);
        return;
      }

      try {
        root = am5.Root.new(containerRef.current);
        root.numberFormatter.set('numberFormat', '#,###.00');

        const chart = root.container.children.push(am5map.MapChart.new(root, {
          projection: am5map.geoOrthographic(),
          panX: 'rotateX',
          panY: 'rotateY',
          wheelY: 'none',
          pinchZoom: true,
          minZoomLevel: MIN_GLOBE_ZOOM,
          maxZoomLevel: MAX_GLOBE_ZOOM,
          homeZoomLevel: HOME_GLOBE_ZOOM,
          rotationX: rotation,
          rotationY: -8,
        }));

        chartRef.current = chart;

      const graticule = chart.series.push(am5map.GraticuleSeries.new(root, {}));
      graticule.mapLines.template.setAll({
        stroke: am5.color(0x8a826f),
        strokeOpacity: 0.13,
        strokeWidth: 0.7,
      });

      const polygons = chart.series.push(am5map.MapPolygonSeries.new(root, {
        geoJSON: worldLow,
        exclude: ['AQ'],
      }));
      polygonSeriesRef.current = polygons;

      polygons.mapPolygons.template.setAll({
        fill: am5.color(0x292a26),
        stroke: am5.color(0x6c695f),
        strokeWidth: 0.65,
        strokeOpacity: 0.72,
        interactive: true,
        cursorOverStyle: 'pointer',
        tooltipText: '{name}',
      });
      polygons.mapPolygons.template.states.create('hover', {
        fill: am5.color(0x4b493f),
      });
      polygons.mapPolygons.template.states.create('active', {
        fill: am5.color(0x806c43),
        stroke: am5.color(0xd7b878),
      });
        polygons.mapPolygons.template.adapters.add('tooltipText', (_text: string, target: any) => {
          const iso = String(target.dataItem?.get('id') ?? '');
          const marketId = isoToMarket[iso];
          const matchedMarket = markets.find((market) => market.id === marketId);
          return matchedMarket ? `${matchedMarket.country} · ${matchedMarket.proxySymbol}` : '{name}';
        });
        polygons.mapPolygons.template.events.on('click', (event: any) => {
          const iso = event.target.dataItem?.get('id');
          const marketId = isoToMarket[String(iso)];
          if (marketId) onSelectRef.current(marketId);
        });

      const points = chart.series.push(am5map.MapPointSeries.new(root, {}));
      points.bullets.push((bulletRoot: any, _series: any, dataItem: any) => {
        const context = dataItem.dataContext as { id: string; country: string; proxySymbol: string };
        const marker = am5.Container.new(bulletRoot, {
          width: 24,
          height: 24,
          centerX: am5.p50,
          centerY: am5.p50,
          cursorOverStyle: 'pointer',
          tooltipText: `${context.country} · ${context.proxySymbol}`,
        });
        marker.children.push(am5.Circle.new(bulletRoot, {
          radius: 8,
          centerX: am5.p50,
          centerY: am5.p50,
          fill: am5.color(0xd7b878),
          fillOpacity: 0.12,
          strokeOpacity: 0,
        }));
        marker.children.push(am5.Circle.new(bulletRoot, {
          radius: 3.2,
          centerX: am5.p50,
          centerY: am5.p50,
          fill: am5.color(0xd7b878),
          stroke: am5.color(0x0d0e0d),
          strokeWidth: 1.5,
        }));
        marker.events.on('click', () => onSelectRef.current(context.id));
        return am5.Bullet.new(bulletRoot, { sprite: marker });
      });
      points.data.setAll(markets.map((market) => ({
        id: market.id,
        country: market.country,
        proxySymbol: market.proxySymbol,
        geometry: { type: 'Point', coordinates: [market.lon, market.lat] },
      })));

        chart.appear(700, 80);
        setLoadFailed(false);
        setReady(true);
      } catch {
        root?.dispose();
        root = undefined;
        chartRef.current = null;
        polygonSeriesRef.current = null;
        if (!cancelled) {
          setReady(false);
          setLoadFailed(true);
        }
      }
    };

    initialise();
    return () => {
      cancelled = true;
      if (retryTimer) clearTimeout(retryTimer);
      chartRef.current = null;
      polygonSeriesRef.current = null;
      root?.dispose();
    };
  }, [markets]);

  useEffect(() => {
    const chart = chartRef.current;
    if (!chart) return;
    const am5 = window.am5;
    chart.animate({
      key: 'rotationX',
      to: rotation,
      duration: 620,
      easing: am5?.ease?.out(am5.ease.cubic),
    });
  }, [rotation]);

  useEffect(() => {
    const polygons = polygonSeriesRef.current;
    if (!polygons) return;
    activePolygonRef.current?.set('active', false);
    const iso = marketToIso[selectedId];
    const polygon = iso ? polygons.getDataItemById(iso)?.get('mapPolygon') : undefined;
    polygon?.set('active', true);
    activePolygonRef.current = polygon;
  }, [selectedId, ready]);

  function changeZoom(direction: 'in' | 'out') {
    const chart = chartRef.current;
    if (!chart) return;
    const current = Number(chart.get('zoomLevel')) || HOME_GLOBE_ZOOM;
    const next = direction === 'in'
      ? Math.min(MAX_GLOBE_ZOOM, current * 1.28)
      : Math.max(MIN_GLOBE_ZOOM, current / 1.28);
    chart.animate({ key: 'zoomLevel', to: next, duration: 260 });
  }

  function resetCamera() {
    const chart = chartRef.current;
    if (!chart) return;
    chart.animate({ key: 'zoomLevel', to: HOME_GLOBE_ZOOM, duration: 360 });
    chart.animate({ key: 'rotationX', to: rotation, duration: 420 });
    chart.animate({ key: 'rotationY', to: -8, duration: 420 });
  }

  return (
    <div className="market-globe-shell" aria-label="Interactive draggable world market globe">
      <div className="market-globe-visual">
        {!ready && (
          <div className={`globe-loading ${loadFailed ? 'failed' : ''}`} aria-live="polite">
            {loadFailed ? 'Globe unavailable on this connection — choose a market below.' : 'Loading world markets…'}
          </div>
        )}
        <div ref={containerRef} className="market-globe-canvas" />
        <div className="globe-camera-controls" role="group" aria-label="Globe camera controls">
          <button type="button" disabled={!ready} onClick={() => changeZoom('in')} aria-label="Zoom globe in"><Plus size={15} /></button>
          <button type="button" disabled={!ready} onClick={() => changeZoom('out')} aria-label="Zoom globe out"><Minus size={15} /></button>
          <button type="button" disabled={!ready} onClick={resetCamera} aria-label="Reset globe camera"><RotateCcw size={14} /></button>
        </div>
      </div>
      <div className="globe-interaction-note">Drag or swipe to rotate · Hover for ETF ticker · Select a highlighted market</div>
    </div>
  );
}
