import React, { useState } from 'react';

const mockProfiles = [
  {
    id: 1,
    name: 'Fatima Khan',
    age: 25,
    contactPerson: 'Father',
    email: 'bu*********@***.com',
    phone: '03*******4',
    altPhone: '03*******4',
    relation: 'father',
    profileType: 'matchmaker',
    gender: 'Female',
    maritalStatus: 'Single',
    height: '5.4',
    caste: 'Butt',
    religion: 'Islam',
    occupation: 'None',
    education: 'BS Botany',
    languages: 'English, Urdu',
    address: 'Ba***************',
    nationality: 'Pakistan',
    partner: {
      age: '26-30',
      height: '5.8',
      maritalStatus: 'Single',
      education: 'BS/ADS',
      professional: 'Businessman/Engineer/Doctor',
      religion: 'Islam',
      maslak: 'Not specified',
      caste: 'Butt',
      country: 'Pakistan/Canada/USA/UAE',
      city: 'Lahore',
      other: 'Caste must be Butt',
    },
    additional: {
      hobbies: 'Cooking',
      languages: 'English, Urdu',
      disability: 'None',
      medical: 'None',
      other: 'None',
    },
    property: {
      location: 'Own House in Manga Mandi',
      assets: 'Car',
    },
  },
  {
    id: 2,
    name: 'Ahmed Ali',
    age: 28,
    contactPerson: 'Mother',
    email: 'ah*********@***.com',
    phone: '03*******5',
    altPhone: '03*******5',
    relation: 'mother',
    profileType: 'direct',
    gender: 'Male',
    maritalStatus: 'Single',
    height: '5.8',
    caste: 'Butt',
    religion: 'Islam',
    occupation: 'Software Engineer',
    education: 'MS Computer Science',
    languages: 'English, Urdu, Arabic',
    address: 'D***************',
    nationality: 'Pakistan',
    partner: {
      age: '22-26',
      height: '5.2-5.6',
      maritalStatus: 'Single',
      education: 'BS/MS',
      professional: 'Any',
      religion: 'Islam',
      maslak: 'Sunni',
      caste: 'Butt',
      country: 'Pakistan',
      city: 'Lahore/Islamabad',
      other: 'Religious family preferred',
    },
    additional: {
      hobbies: 'Reading, Gaming',
      languages: 'English, Urdu, Arabic',
      disability: 'None',
      medical: 'None',
      other: 'Practicing Muslim',
    },
    property: {
      location: 'Own House in DHA Phase 8 (1 Kanal)',
      assets: 'Car, Business',
    },
  },
];

export default function ProfileComparison() {
  const [firstProfile, setFirstProfile] = useState(mockProfiles[1]);
  const [secondProfile, setSecondProfile] = useState(mockProfiles[0]);

  return (
    <div className="container my-4">
      <h2 className="fw-bold">Profile Comparison</h2>
      <p className="text-muted">Compare two marriage profiles side by side</p>

      {/* Dropdowns */}
      <div className="row mb-4">
        <div className="col-md-6">
          <label>Select First Profile</label>
          <select
            className="form-select"
            onChange={(e) => setFirstProfile(mockProfiles.find(p => p.id === parseInt(e.target.value)))}
            value={firstProfile.id}
          >
            {mockProfiles.map(profile => (
              <option key={profile.id} value={profile.id}>
                {profile.name} (ID: {profile.id})
              </option>
            ))}
          </select>
        </div>
        <div className="col-md-6">
          <label>Select Second Profile</label>
          <select
            className="form-select"
            onChange={(e) => setSecondProfile(mockProfiles.find(p => p.id === parseInt(e.target.value)))}
            value={secondProfile.id}
          >
            {mockProfiles.map(profile => (
              <option key={profile.id} value={profile.id}>
                {profile.name} (ID: {profile.id})
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Profile Cards */}
      <div className="row text-center mb-4">
        <div className="col-md-6">
          <div className="compare-card">
            <div className="avatar-lg mx-auto mb-2"></div>
            <h5>{firstProfile.name}</h5>
            <span className="badge bg-light text-muted">ID: {firstProfile.id}</span>
          </div>
        </div>
        <div className="col-md-6">
          <div className="compare-card">
            <div className="avatar-lg mx-auto mb-2"></div>
            <h5>{secondProfile.name}</h5>
            <span className="badge bg-light text-muted">ID: {secondProfile.id}</span>
          </div>
        </div>
      </div>

      {/* Section Renderer */}
      {[
        { title: 'Contact Details', keys: ['contactPerson', 'age', 'email', 'phone', 'altPhone', 'relation', 'profileType'] },
        { title: 'Personal Details', keys: ['gender', 'maritalStatus', 'height', 'caste', 'religion', 'occupation', 'education', 'languages', 'address', 'nationality'] },
        { title: 'Partner Preference', keys: Object.keys(firstProfile.partner), nested: 'partner' },
        { title: 'Additional Information', keys: Object.keys(firstProfile.additional), nested: 'additional' },
        { title: 'Property Details', keys: Object.keys(firstProfile.property), nested: 'property' },
      ].map((section, i) => (
        <div className="row mb-4" key={i}>
          <div className="col-md-6">
            <div className="compare-card">
              <h6 className="mb-3"><i className="bi bi-person-lines-fill me-2"></i>{section.title}</h6>
              {section.keys.map(key => (
                <div className="d-flex justify-content-between mb-1" key={key}>
                  <span className="text-muted">{formatLabel(key)}</span>
                  <span>{section.nested ? firstProfile[section.nested][key] : firstProfile[key]}</span>
                </div>
              ))}
            </div>
          </div>
          <div className="col-md-6">
            <div className="compare-card">
              <h6 className="mb-3"><i className="bi bi-person-lines-fill me-2"></i>{section.title}</h6>
              {section.keys.map(key => (
                <div className="d-flex justify-content-between mb-1" key={key}>
                  <span className="text-muted">{formatLabel(key)}</span>
                  <span>{section.nested ? secondProfile[section.nested][key] : secondProfile[key]}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}

const formatLabel = (key) =>
  key
    .replace(/([A-Z])/g, ' $1')
    .replace(/^./, str => str.toUpperCase())
    .replace('Alt Phone', 'Alt. Phone')
    .replace('Id', 'ID');
