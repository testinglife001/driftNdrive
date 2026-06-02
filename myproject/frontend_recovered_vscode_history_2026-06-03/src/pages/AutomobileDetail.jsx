// 📁 frontend/src/pages/AutomobileDetail.jsx
import React, { useEffect, useState } from "react";
import { useParams } from "react-router-dom";   // ✅ ADD
import { fetchGroupPackage } from "../api/automobile";
import GroupLauncher from "../components/GroupLauncher";

const AutomobileDetail = () => {
  const { id } = useParams();   // ✅ GET ID FROM URL

  const [data, setData] = useState(null);

  useEffect(() => {
    if (!id) return;

    fetchGroupPackage(id)
      .then(setData)
      .catch((err) => console.error(err));

  }, [id]);

  return (
    <div>
      <h1>Car Detail</h1>

      {!id && <p>❌ No car ID provided</p>}

      {data && <GroupLauncher data={data} />}
    </div>
  );
};

export default AutomobileDetail;
