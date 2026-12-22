import React, { useCallback, useEffect, useRef, useState } from "react";

interface HorizontalCarouselProps {
  title: string;
  children: React.ReactNode;
}

export function HorizontalCarousel({ title, children }: HorizontalCarouselProps) {
  const trackRef = useRef<HTMLDivElement>(null);
  const [canScrollLeft, setCanScrollLeft] = useState(false);
  const [canScrollRight, setCanScrollRight] = useState(false);

  const updateScrollButtons = useCallback(() => {
    const el = trackRef.current;
    if (!el) return;
    setCanScrollLeft(el.scrollLeft > 8);
    setCanScrollRight(el.scrollLeft + el.clientWidth < el.scrollWidth - 8);
  }, []);

  useEffect(() => {
    updateScrollButtons();
    const timer = window.setTimeout(updateScrollButtons, 150);
    window.addEventListener("resize", updateScrollButtons);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("resize", updateScrollButtons);
    };
  }, [children, updateScrollButtons]);

  const scrollByAmount = (direction: -1 | 1) => {
    const el = trackRef.current;
    if (!el) return;
    const step = Math.max(260, Math.round(el.clientWidth * 0.78));
    el.scrollBy({ left: direction * step, behavior: "smooth" });
  };

  return (
    <section className="carousel-section">
      <div className="shelf-header">
        <h2 className="shelf-title">{title}</h2>
        <div className="carousel-controls">
          <button
            type="button"
            className="carousel-arrow-btn"
            aria-label={`Scroll ${title} left`}
            title="Scroll left"
            disabled={!canScrollLeft}
            onClick={() => scrollByAmount(-1)}
          >
            <i className="fa-solid fa-chevron-left" />
          </button>
          <button
            type="button"
            className="carousel-arrow-btn"
            aria-label={`Scroll ${title} right`}
            title="Scroll right"
            disabled={!canScrollRight}
            onClick={() => scrollByAmount(1)}
          >
            <i className="fa-solid fa-chevron-right" />
          </button>
        </div>
      </div>

      <div className="carousel-shell">
        {canScrollLeft && (
          <button
            type="button"
            className="carousel-edge-btn left"
            aria-label={`Previous ${title}`}
            onClick={() => scrollByAmount(-1)}
          >
            <i className="fa-solid fa-chevron-left" />
          </button>
        )}

        <div
          ref={trackRef}
          className="horizontal-scroll"
          onScroll={updateScrollButtons}
        >
          {children}
        </div>

        {canScrollRight && (
          <button
            type="button"
            className="carousel-edge-btn right"
            aria-label={`Next ${title}`}
            onClick={() => scrollByAmount(1)}
          >
            <i className="fa-solid fa-chevron-right" />
          </button>
        )}
      </div>
    </section>
  );
}
