import React, { useState } from "react";

const CollapsibleSection = ({ title, children, defaultOpen = false, color = "#f7f7f7" }) => {
  const [open, setOpen] = useState(defaultOpen);

  return (
    <div
      style={{
        border: "1px solid #ddd",
        marginBottom: "10px",
        borderRadius: "6px"
      }}
    >
      <div
        onClick={() => setOpen(!open)}
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          cursor: "pointer",
          padding: "10px",
          background: color, // ✅ custom color
          fontWeight: "bold"
        }}
      >
        <h3 style={{ margin: 0 }}>{title}</h3>
        <span style={{ fontSize: "20px" }}>{open ? "−" : "+"}</span>
      </div>

      {open && <div style={{ padding: "10px" }}>{children}</div>}
    </div>
  );
};

export default CollapsibleSection;
