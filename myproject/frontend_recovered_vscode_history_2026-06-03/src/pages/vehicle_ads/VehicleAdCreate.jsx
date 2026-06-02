import React, { useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import api from "../../api/axios";
import { ENDPOINTS } from "../../api/endpoints";
import { isEmptyValue } from "../../utils/formUtils";

const VehicleAdCreate = () => {
  const navigate = useNavigate();
  const audioInputRef = useRef(null);
  const [inputType, setInputType] = useState("text");
  const [rawText, setRawText] = useState("");
  const [imageFile, setImageFile] = useState(null);
  const [audioFile, setAudioFile] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [recording, setRecording] = useState(false);
  const recorderRef = useRef(null);
  const chunksRef = useRef([]);

  const handleSubmit = async () => {
    setError("");
    if (inputType === "text" && isEmptyValue(rawText)) {
      setError("Vehicle text is required.");
      return;
    }
    if (inputType === "image" && !imageFile) {
      setError("Image is required.");
      return;
    }
    if (inputType === "audio" && !audioFile) {
      setError("Audio file is required.");
      return;
    }
    setLoading(true);
    try {
      const form = new FormData();
      if (inputType === "text") {
        form.append("vehicle_text", rawText);
      }
      if (inputType === "image" && imageFile) {
        form.append("image", imageFile);
      }
      if (inputType === "audio" && audioFile) {
        form.append("audio", audioFile);
      }

      const res = await api.post(ENDPOINTS.GENERATE_AD, form, {
        headers: { "Content-Type": "multipart/form-data" },
      });
      navigate(`/dashboard/vehicle-ads/${res.data.id}`);
    } catch (err) {
      setError(err.response?.data?.detail || "Failed to create ad.");
    } finally {
      setLoading(false);
    }
  };

  const startRecording = async () => {
    setError("");
    if (!navigator.mediaDevices?.getUserMedia) {
      setError("Recording not supported in this browser.");
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const recorder = new MediaRecorder(stream);
      recorderRef.current = recorder;
      chunksRef.current = [];

      recorder.ondataavailable = (e) => {
        if (e.data && e.data.size > 0) chunksRef.current.push(e.data);
      };
      recorder.onstop = () => {
        const blob = new Blob(chunksRef.current, { type: "audio/webm" });
        const file = new File([blob], "recording.webm", { type: "audio/webm" });
        setAudioFile(file);
        if (audioInputRef.current) {
          const dt = new DataTransfer();
          dt.items.add(file);
          audioInputRef.current.files = dt.files;
        }
      };

      recorder.start();
      setRecording(true);
    } catch (err) {
      setError("Microphone access denied or unavailable.");
    }
  };

  const stopRecording = () => {
    if (recorderRef.current && recorderRef.current.state !== "inactive") {
      recorderRef.current.stop();
    }
    setRecording(false);
  };

  return (
    <div className="max-w-3xl mx-auto px-4 py-8">
      <h1 className="text-3xl font-black text-gray-900">Create Vehicle Ad</h1>
      <p className="text-sm text-gray-500 mt-1">Generate ads from text, image, or audio</p>

      <div className="mt-6 bg-white border border-gray-100 rounded-2xl p-6 space-y-6">
        <div>
          <label className="block text-xs font-black uppercase tracking-widest text-gray-400 mb-2">
            Input Type
          </label>
          <select
            value={inputType}
            onChange={(e) => setInputType(e.target.value)}
            className="w-full px-4 py-2 rounded-xl border border-gray-200 text-sm"
          >
            <option value="text">Text</option>
            <option value="image">Image (OCR)</option>
            <option value="audio">Audio (Speech-to-Text)</option>
          </select>
        </div>

        {inputType === "text" && (
          <div>
            <label className="block text-xs font-black uppercase tracking-widest text-gray-400 mb-2">
              Vehicle Text
            </label>
            <textarea
              value={rawText}
              onChange={(e) => setRawText(e.target.value)}
              placeholder="Paste vehicle details..."
              className="w-full h-48 p-4 rounded-xl border border-gray-200 text-sm"
            />
          </div>
        )}

        {inputType === "image" && (
          <div>
            <label className="block text-xs font-black uppercase tracking-widest text-gray-400 mb-2">
              Upload Image
            </label>
            <input
              type="file"
              accept="image/*"
              onChange={(e) => setImageFile(e.target.files?.[0] || null)}
              className="w-full text-sm"
            />
          </div>
        )}

        {inputType === "audio" && (
          <div className="space-y-3">
            <label className="block text-xs font-black uppercase tracking-widest text-gray-400 mb-2">
              Upload or Record Audio
            </label>
            <input
              ref={audioInputRef}
              type="file"
              accept="audio/*"
              onChange={(e) => setAudioFile(e.target.files?.[0] || null)}
              className="w-full text-sm"
            />
            <div className="flex gap-2">
              <button
                type="button"
                onClick={startRecording}
                disabled={recording}
                className="px-4 py-2 rounded-xl bg-black text-white text-xs font-black uppercase tracking-widest disabled:opacity-60"
              >
                Record
              </button>
              <button
                type="button"
                onClick={stopRecording}
                disabled={!recording}
                className="px-4 py-2 rounded-xl bg-gray-100 text-gray-700 text-xs font-black uppercase tracking-widest disabled:opacity-60"
              >
                Stop
              </button>
            </div>
            <p className="text-[11px] text-gray-500">Recording works on HTTPS or localhost.</p>
          </div>
        )}

        {error && <div className="text-sm text-red-600">{error}</div>}

        <button
          onClick={handleSubmit}
          disabled={loading}
          className="w-full py-3 rounded-2xl bg-blue-600 text-white text-xs font-black uppercase tracking-widest disabled:opacity-60"
        >
          {loading ? "Processing..." : "Generate Ad"}
        </button>
      </div>
    </div>
  );
};

export default VehicleAdCreate;
