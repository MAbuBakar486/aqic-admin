import React, { useEffect, useState } from "react";
import Select from "react-select";
import makeAnimated from "react-select/animated";

const animatedComponents = makeAnimated();

export default function CountrySelectorDropdown({ pkCountries, setPkCountries }) {
  const [countryOptions, setCountryOptions] = useState([]);

  // Fetch all countries on mount
  useEffect(() => {
    fetch("https://restcountries.com/v3.1/all?fields=name,cca2")
      .then((res) => res.json())
      .then((data) => {
        const options = data
          .map((c) => ({
            value: c.name.common,
            label: c.name.common,
          }))
          .sort((a, b) => a.label.localeCompare(b.label));
        setCountryOptions(options);
      })
      .catch((err) => console.error("Error fetching countries:", err));
  }, []);

  // Build selected values from pkCountries (array of strings)
  const selected = countryOptions.filter((c) => pkCountries.includes(c.value));

  return (
    <div>
      <label className="block mb-2 font-semibold">Select Countries</label>
      <Select
        closeMenuOnSelect={false}
        components={animatedComponents}
        isMulti
        options={countryOptions}
        value={selected}
        onChange={(vals) => setPkCountries(vals.map((v) => v.value))}
        placeholder="Search or select countries..."
      />

      {pkCountries.length > 0 && (
        <div className="mt-3">
          <p className="font-medium">Partner Prefer Countries:</p>
          <p className="text-sm">{pkCountries.join(", ")}</p>
        </div>
      )}
    </div>
  );
}
