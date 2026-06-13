import React from 'react';
import { useNavigate } from 'react-router-dom';

export default function MatchModal({ match, onClose }) {

  const navigate = useNavigate();

  const handleEdit = (profile) => {
    navigate('/edit-profile', { state: { profile } });
  };
  return (
    <div className="modal-backdrop-custom">
      <div className="modal-content-custom">
        <div className="d-flex justify-content-between align-items-start mb-3">
          <div>
            <h5 className="fw-bold">Match Details & Management</h5>
            <p className="text-muted">
              Manage the match between {match.user1.name} and {match.user2.name}
            </p>
          </div>
          <button className="btn-close" onClick={onClose}></button>
        </div>

        {/* Users & Compatibility */}
        <div className="d-flex justify-content-between align-items-center mb-4 flex-wrap text-center">
          <div className="w-25">
            <div className="avatar-lg mx-auto">{match.user1.initials}</div>
            <strong>{match.user1.name}</strong>
            <div className="text-muted small">{match.user1.age} years old</div>
          </div>

          <div>
            <h2 className="text-success fw-bold">{match.percentage}%</h2>
            <p className="text-muted mb-1">Compatibility</p>
            <span className="badge bg-primary">{match.status}</span>
          </div>

          <div className="w-25">
            <div className="avatar-lg mx-auto">{match.user2.initials}</div>
            <strong>{match.user2.name}</strong>
            <div className="text-muted small">{match.user2.age} years old</div>
          </div>
        </div>

        {/* Status Grid */}
        <div className="row text-start mb-4">
          <div className="col-6 border">
            <h6>Acceptance Status</h6>
            <div>Amanda Davis Accepted: ✅</div>
            <div>James Wilson Accepted: ❌</div>
          </div>
          <div className="col-6 border p-2">
            <h6>Payment Status</h6>
            <div>Amanda Davis Paid: ✅</div>
            <div>James Wilson Paid: ✅</div>
          </div>
        </div>

        {/* Buttons */}
        <div className="d-flex justify-content-start mt-5">
          {/* <button className="btn btn-primary"  onClick={handleEdit}>Save Changes</button> */}
          <button className="btn btn-outline-secondary ms-3">View Profiles</button>
          <button className="btn btn-danger ms-3" onClick={onClose}>Cancel Match</button>
        </div>
      </div>
    </div>
  );
}
