import React from "react";

export const AboutSection: React.FC = () => {
  return (
    <div
      style={{
        width: "800px",
        height: "880px",
        padding: "136px 40px 40px",
        backgroundColor: "#FFFFFF",
        boxSizing: "border-box",
        display: "flex",
        flexDirection: "column",
        justifyContent: "flex-start",
        alignItems: "stretch",
        fontFamily:
          '"Geist Variable", "Geist", -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
        position: "relative",
        overflow: "hidden"
      }}
    >
      {/* Background rectangle */}
      <div
        style={{
          position: "absolute",
          top: 0,
          left: 0,
          width: "800px",
          height: "345.6px",
          background:
            "linear-gradient(180deg, rgba(240, 248, 255, 1) 0%, rgba(240, 248, 255, 0) 100%)",
          zIndex: 0,
          pointerEvents: "none"
        }}
      />

      <style
        dangerouslySetInnerHTML={{
          __html: `
        body {
          margin: 0;
          padding: 0;
        }
      `
        }}
      />

      {/* Container holding top section and stats card */}
      <div
        style={{
          display: "flex",
          flexDirection: "column",
          gap: "40px",
          width: "100%",
          alignItems: "stretch",
          position: "relative",
          zIndex: 1
        }}
      >
        {/* Top Text & Brand Container */}
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            gap: "16px",
            width: "100%",
            alignItems: "stretch"
          }}
        >
          {/* Brand Row */}
          <div
            style={{
              display: "flex",
              flexDirection: "row",
              justifyContent: "flex-start",
              alignItems: "center",
              gap: "4px"
            }}
          >
            {/* Pill Logo */}
            <div
              style={{
                padding: "8px",
                backgroundColor: "#005095",
                borderRadius: "8px",
                display: "flex",
                justifyContent: "center",
                alignItems: "center"
              }}
            >
              <svg
                width="16"
                height="16"
                viewBox="0 0 16 16"
                fill="none"
                xmlns="http://www.w3.org/2000/svg"
              >
                <path
                  d="M8 0L14.9282 4V12L8 16L1.0718 12V4L8 0Z"
                  fill="white"
                />
              </svg>
            </div>
            {/* Pill Text */}
            <div
              style={{
                padding: "4px 8px",
                backgroundColor: "#F5F5F5",
                borderRadius: "8px",
                display: "flex",
                justifyContent: "center",
                alignItems: "center"
              }}
            >
              <span
                style={{
                  fontSize: "13px",
                  fontWeight: 500,
                  color: "#0A0A0A",
                  lineHeight: "22px"
                }}
              >
                About SENTRI
              </span>
            </div>
          </div>

          {/* Heading */}
          <h1
            style={{
              margin: 0,
              fontSize: "60px",
              fontWeight: 600,
              lineHeight: "72px",
              color: "#0A0A0A",
              letterSpacing: "-0.0008em",
              textAlign: "left"
            }}
          >
            Empowering Connected Operations
          </h1>

          {/* Supporting Description */}
          <div
            style={{
              paddingTop: "12px",
              width: "100%"
            }}
          >
            <p
              style={{
                margin: 0,
                fontSize: "18px",
                fontWeight: 400,
                lineHeight: "28px",
                color: "#737373",
                textAlign: "left"
              }}
            >
              SENTRI is a centralized Device Management Platform that empowers
              organizations to gain complete visibility and control over their
              connected devices and network infrastructure. Built for modern
              operations, SENTRI simplifies monitoring, configuration, and
              lifecycle management while helping businesses improve reliability,
              security, and operational performance at scale.
            </p>
          </div>
        </div>

        {/* Stats Grid / Card */}
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "1fr 1fr",
            gap: "48px 32px",
            padding: "24px",
            background: "linear-gradient(180deg, #F0F8FF 0%, #FFFFFF 100%)",
            borderRadius: "16px",
            width: "100%",
            boxSizing: "border-box"
          }}
        >
          {/* Stat Item 1 */}
          <div
            style={{
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              justifyContent: "center",
              gap: "20px"
            }}
          >
            <span
              style={{
                fontSize: "60px",
                fontWeight: 600,
                lineHeight: "60px",
                color: "#005095",
                letterSpacing: "-0.0008em"
              }}
            >
              1.500+
            </span>
            <span
              style={{
                fontSize: "18px",
                fontWeight: 600,
                lineHeight: "28px",
                color: "#0A0A0A",
                textAlign: "center"
              }}
            >
              Device Managed
            </span>
          </div>

          {/* Stat Item 2 */}
          <div
            style={{
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              justifyContent: "center",
              gap: "20px"
            }}
          >
            <span
              style={{
                fontSize: "60px",
                fontWeight: 600,
                lineHeight: "60px",
                color: "#005095",
                letterSpacing: "-0.0008em"
              }}
            >
              50+
            </span>
            <span
              style={{
                fontSize: "18px",
                fontWeight: 600,
                lineHeight: "28px",
                color: "#0A0A0A",
                textAlign: "center"
              }}
            >
              Nationwide Deployment
            </span>
          </div>

          {/* Stat Item 3 */}
          <div
            style={{
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              justifyContent: "center",
              gap: "20px"
            }}
          >
            <span
              style={{
                fontSize: "60px",
                fontWeight: 600,
                lineHeight: "60px",
                color: "#005095",
                letterSpacing: "-0.0008em"
              }}
            >
              100+
            </span>
            <span
              style={{
                fontSize: "18px",
                fontWeight: 600,
                lineHeight: "28px",
                color: "#0A0A0A",
                textAlign: "center"
              }}
            >
              Business Connected
            </span>
          </div>

          {/* Stat Item 4 */}
          <div
            style={{
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              justifyContent: "center",
              gap: "20px"
            }}
          >
            <span
              style={{
                fontSize: "60px",
                fontWeight: 600,
                lineHeight: "60px",
                color: "#005095",
                letterSpacing: "-0.0008em"
              }}
            >
              200+
            </span>
            <span
              style={{
                fontSize: "18px",
                fontWeight: 600,
                lineHeight: "28px",
                color: "#0A0A0A",
                textAlign: "center"
              }}
            >
              Active Users
            </span>
          </div>
        </div>
      </div>
    </div>
  );
};
