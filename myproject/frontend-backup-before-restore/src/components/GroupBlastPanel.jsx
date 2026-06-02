// 📁 src/components/GroupBlastPanel.jsx
import React, { useEffect, useState } from "react";
import { fetchGroupPackage } from "../api/automobile";

export default function GroupBlastPanel({ carId }) {
  const [data, setData] = useState(null);

  useEffect(() => {
    fetchGroupPackage(carId).then(setData);
  }, [carId]);

  const start = () => {
    navigator.clipboard.writeText(data.caption);

    let i = 0;
    const run = () => {
      if (i >= data.groups.length) return;
      window.open(data.groups[i], "_blank");
      i++;
      setTimeout(run, 25000);
    };

    run();
  };

  if (!data) return <p>Loading...</p>;

  return (
    <div>
      <textarea value={data.caption} readOnly />
      <button onClick={start}>Start Blast</button>
    </div>
  );
}
