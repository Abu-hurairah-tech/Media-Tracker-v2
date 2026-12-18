import { useState } from "react";

interface StarRatingProps {
  value: number;
  onChange?: (rating: number) => void;
  readOnly?: boolean;
  size?: number;
  showValue?: boolean;
}

export function StarRating({
  value,
  onChange,
  readOnly = false,
  size = 20,
  showValue = true,
}: StarRatingProps) {
  const [hoverVal, setHoverVal] = useState<number | null>(null);
  const activeVal = hoverVal ?? value;

  return (
    <div
      className="star-rating-row"
      onMouseLeave={() => setHoverVal(null)}
      aria-label={`Rating ${value} out of 5 stars`}
    >
      {[1, 2, 3, 4, 5].map((star) => {
        const halfScore = star - 0.5;
        const fullScore = star;
        const fillType =
          activeVal >= fullScore
            ? "full"
            : activeVal >= halfScore
              ? "half"
              : "empty";

        return (
          <div
            key={star}
            className="star-half-wrapper"
            style={{ width: size + 2, height: size + 2, fontSize: size }}
          >
            {!readOnly && onChange && (
              <>
                <button
                  type="button"
                  className="star-half-btn left"
                  title={`${halfScore} stars`}
                  aria-label={`Rate ${halfScore} stars`}
                  onMouseEnter={() => setHoverVal(halfScore)}
                  onClick={() => onChange(value === halfScore ? 0 : halfScore)}
                />
                <button
                  type="button"
                  className="star-half-btn right"
                  title={`${fullScore} stars`}
                  aria-label={`Rate ${fullScore} stars`}
                  onMouseEnter={() => setHoverVal(fullScore)}
                  onClick={() => onChange(value === fullScore ? 0 : fullScore)}
                />
              </>
            )}
            <i
              className={
                fillType === "full"
                  ? "fa-solid fa-star"
                  : fillType === "half"
                    ? "fa-solid fa-star-half-stroke"
                    : "fa-regular fa-star"
              }
              style={{
                color: fillType === "empty" ? "var(--mv-text-subtle)" : "#f1c40f",
                pointerEvents: "none",
              }}
            />
          </div>
        );
      })}
      {showValue && (
        <span
          style={{
            marginLeft: "6px",
            fontSize: "13px",
            fontWeight: 700,
            color: value > 0 ? "#f1c40f" : "var(--mv-text-muted)",
          }}
        >
          {value > 0 ? `${value.toFixed(1)}★` : "Unrated"}
        </span>
      )}
    </div>
  );
}
