// 📁 frontend/src/components/GroupLauncher.jsx
import React, { useState } from "react";

const GroupLauncher = ({ data }) => {
  const [index, setIndex] = useState(0);
  const BATCH = 5;

  const launch = () => {
    // Copy caption → extension will read clipboard
    navigator.clipboard.writeText(data.caption);

    // Open image
    if (data.image) {
      window.open(data.image, "_blank");
    }

    // Open group batch
    const batch = data.groups.slice(index, index + BATCH);

    batch.forEach((g) => window.open(g, "_blank"));

    setIndex(index + BATCH);
  };

  return (
    <div>
      <h2>🚀 PRO Group Blast</h2>
      <button onClick={launch}>Launch Batch</button>
      <p>{index} / {data.groups.length}</p>
    </div>
  );
};

export default GroupLauncher;
