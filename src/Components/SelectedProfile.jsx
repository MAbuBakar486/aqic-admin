import React, { useState } from "react";

const ModalHeader = ({ selectedProfile, setSelectedProfile }) => {
  const [copied, setCopied] = useState(false);

  const handleCopyLink = () => {
    const link = `https://madanimarriage.com/profiles/${selectedProfile.id}`;
    navigator.clipboard.writeText(link).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000); // Reset text after 2 sec
    });
  };

  return (
    <div className="modal-header" style={{ alignItems: "center" }}>
      <h5 className="modal-title" style={{ flex: "1" }}>
        {selectedProfile.name} - Full Profile
      </h5>

      <a
        href={`https://admin.madanimarriage.com/profiles/${selectedProfile.id}`}
        style={{ textDecoration: "none", marginRight: "100px" }}
        target="_blank"
        rel="noopener noreferrer"
      >
        See Complete profile
      </a>

      {/* Share button */}
      <button
        onClick={handleCopyLink}
        style={{
          background: "none",
          border: "none",
          color: copied ? "green" : "#007bff",
          cursor: "pointer",
          fontWeight: "bold",
          fontSize: "0.9rem",
          marginRight: "25px",
        }}
        title="Copy profile link"
      >
        🔗 {copied ? "Copied!" : "Share"}
      </button>

      <button
        type="button"
        className="btn-close"
        onClick={() => setSelectedProfile(null)}
      ></button>
    </div>
  );
};

export default ModalHeader;
