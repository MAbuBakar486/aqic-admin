import React from "react";

const ScreenTooSmall = () => {
  return (
    <div className="screen-warning">
      <div className="warning-box">
        <div className="monitor">
          <div className="monitor-screen">
            <div className="phone"></div>
            <div className="red-cross">✕</div>
          </div>
          <div className="monitor-stand"></div>
        </div>
        <h2>Window Screen too small</h2>
        <p>
          You're signed in! But it seems the window is too small <br />
          or zoomed in. Please use a larger screen (desktop/laptop).
        </p>
      </div>
    </div>
  );
};

export default ScreenTooSmall;
