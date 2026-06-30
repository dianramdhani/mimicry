import React, { useEffect, useState } from "react";

interface ButtonProps {
  label: string;
  style?: React.CSSProperties;
  asyncDelay?: number;
  asyncImage?: boolean;
  fontDelay?: number;
  fontFamily?: string;
  useMimicryReadyHook?: boolean;
}

export const Button: React.FC<ButtonProps> = ({
  label,
  style,
  asyncDelay,
  asyncImage,
  fontDelay,
  fontFamily = "sans-serif",
  useMimicryReadyHook
}) => {
  const [loading, setLoading] = useState(asyncDelay ? true : false);
  const [imageUrl, setImageUrl] = useState<string | null>(null);
  const [isFontReady, setIsFontReady] = useState(fontDelay ? false : true);

  useEffect(() => {
    if (asyncDelay) {
      const timer = setTimeout(() => {
        setLoading(false);
        if (asyncImage) {
          // A simple 1x1 transparent/colored pixel or simple SVG URL as a mock image
          setImageUrl(
            'data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 20 20"><rect width="20" height="20" fill="green"/></svg>'
          );
        }
        if (useMimicryReadyHook) {
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          (window as any).__MIMICRY_READY__ = true;
        }
      }, asyncDelay);

      return () => clearTimeout(timer);
    } else {
      if (useMimicryReadyHook) {
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        (window as any).__MIMICRY_READY__ = true;
      }
    }
  }, [asyncDelay, asyncImage, useMimicryReadyHook]);

  useEffect(() => {
    if (!fontDelay) {
      return;
    }

    const timer = setTimeout(() => {
      setIsFontReady(true);
    }, fontDelay);

    return () => clearTimeout(timer);
  }, [fontDelay]);

  const baseStyle: React.CSSProperties = {
    fontFamily: isFontReady ? fontFamily : "monospace",
    padding: "10px 20px",
    backgroundColor: "#0070f3",
    color: "#fff",
    border: "none",
    borderRadius: "4px",
    cursor: "pointer",
    display: "inline-flex",
    alignItems: "center",
    justifyContent: "center",
    gap: "8px",
    boxSizing: "border-box",
    ...style
  };

  return (
    <button style={baseStyle}>
      {loading ? (
        <span>Loading...</span>
      ) : (
        <>
          {imageUrl && (
            <img src={imageUrl} alt="icon" style={{ width: 20, height: 20 }} />
          )}
          <span>{label}</span>
        </>
      )}
    </button>
  );
};
