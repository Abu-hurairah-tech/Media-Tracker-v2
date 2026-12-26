export function SkeletonCard() {
  return (
    <div className="media-card" aria-hidden="true">
      <div className="skeleton" style={{ width: "100%", height: "270px", borderRadius: 0 }} />
      <div className="card-content">
        <div className="skeleton" style={{ width: "80%", height: "18px" }} />
        <div style={{ display: "flex", gap: "8px" }}>
          <div className="skeleton" style={{ width: "64px", height: "22px", borderRadius: "20px" }} />
          <div className="skeleton" style={{ width: "82px", height: "22px", borderRadius: "20px" }} />
        </div>
        <div className="skeleton" style={{ width: "100%", height: "12px", marginTop: "8px" }} />
      </div>
    </div>
  );
}

export function SkeletonGrid({ count = 6 }: { count?: number }) {
  return (
    <div className="gallery">
      {Array.from({ length: count }).map((_, idx) => (
        <SkeletonCard key={idx} />
      ))}
    </div>
  );
}
