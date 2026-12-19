import { useState } from "react";
import { FALLBACK_COVER_IMAGE } from "../api/trips";

/**
 * Renders a trip/expedition cover image independently per card.
 * Keeps each card's error state isolated so one broken/missing URL
 * falls back to the neutral expedition SVG without affecting other cards.
 */
function ExpeditionImage({ src, alt, className, style }) {
    const [failedSrc, setFailedSrc] = useState(null);

    const normalizedSrc = typeof src === "string" ? src.trim() : "";
    const activeSrc =
        !normalizedSrc || failedSrc === normalizedSrc
            ? FALLBACK_COVER_IMAGE
            : normalizedSrc;

    return (
        <img
            src={activeSrc}
            alt={alt || "Expedition cover"}
            className={className}
            style={style}
            onError={() => {
                if (normalizedSrc && failedSrc !== normalizedSrc) {
                    setFailedSrc(normalizedSrc);
                }
            }}
        />
    );
}

export default ExpeditionImage;
