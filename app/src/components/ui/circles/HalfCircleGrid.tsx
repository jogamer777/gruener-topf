
import { useEffect, useMemo, useRef, useState } from "react";

import HalfCircleRight from "./HalfCircleRight";
import HalfCircleLeft from "./HalfCircleLeft";
import HalfCircleTop from "./HalfCircleTop";
import HalfCircleBottom from "./HalfCircleBottom";

interface HalfCircleGridProps {
  density?: number;
  gap?: number;
  color?: string;
}

export default function HalfCircleGrid({
  density = 8,
  gap = 6,
  color = "secondary"
}: HalfCircleGridProps) {
  // Speichert die Referenz auf den Grid-Container, um dessen Größe beobachten zu können.
  const containerRef = useRef<HTMLDivElement>(null);

  // Speichert die aktuelle Breite und Höhe des Containers.
  const [size, setSize] = useState({
    width: 0,
    height: 0,
  });

  // Beobachtet die Größe des Grid-Containers und aktualisiert den State bei Größenänderungen.
  useEffect(() => {
    const element = containerRef.current;
    if (!element) return;

    const observer = new ResizeObserver(([entry]) => {
      setSize({
        width: entry.contentRect.width,
        height: entry.contentRect.height,
      });
    });

    observer.observe(element);

    return () => observer.disconnect();
  }, []);
  

  // Speichert die aktuelle Fensterbreite für die responsive Anpassung der Zellgröße.
  const [screenWidth, setScreenWidth] = useState(window.innerWidth);


  // Erkennt Änderungen der Fensterbreite und aktualisiert den entsprechenden State.
  useEffect(() => {
    const updateWidth = () => setScreenWidth(window.innerWidth);

    window.addEventListener("resize", updateWidth);

    return () => window.removeEventListener("resize", updateWidth);
  }, []);

  const responsiveDensity = Math.max(
    8,
    Math.round(density * Math.sqrt(screenWidth / 3840))
  );

  // Quadratische Zellen
  const cellSize = Math.max(1, responsiveDensity);
  const columns = Math.ceil(size.width / (cellSize + gap));
  const rows = Math.ceil(size.height / (cellSize + gap));

  // Generiert zufällige Ausrichtungen für alle Zellen.
  const patterns = useMemo(
    () =>
      Array.from(
        { length: rows * columns },
        () => Math.random() < 0.5
      ),
    [rows, columns]
  );


  return (
    <div
      ref={containerRef}
      className="w-full h-full overflow-hidden"
    >
      {size.width > 0 && size.height > 0 && (
        <div
          className="grid w-max"
          style={{
            gridTemplateColumns: `repeat(${columns}, ${cellSize}px)`,
            gridTemplateRows: `repeat(${rows}, ${cellSize}px)`,
            columnGap: `${gap}px`,
            rowGap: `${gap}px`,
          }}
        >
          {patterns.map((isHorizontal, index) => (
            <div
              key={index}
              className="flex w-full h-full min-w-0 min-h-0 overflow-hidden"
            >
              {isHorizontal ? (
                <div
                  className="flex w-full h-full min-w-0 min-h-0"
                  style={{ gap }}
                >
                  <HalfCircleRight color={ color }/>
                  <HalfCircleLeft color={ color }/>
                </div>
              ) : (
                <div
                  className="flex flex-col w-full h-full min-w-0 min-h-0"
                  style={{ gap }}
                >
                  <HalfCircleBottom color={ color }/>
                  <HalfCircleTop color={ color }/>
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
