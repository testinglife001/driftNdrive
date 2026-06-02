import React, { createContext, useContext, useEffect, useMemo, useRef, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { socialTourSteps } from "./socialTourSteps";

const TourContext = createContext(null);

const TOUR_ACTIVE_KEY = "social_tour_active";
const TOUR_STEP_KEY = "social_tour_step";

const getStored = (key, fallback) => {
  if (typeof window === "undefined") return fallback;
  try {
    const raw = window.localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
};

const setStored = (key, value) => {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // ignore
  }
};

export const TourProvider = ({ children }) => {
  const location = useLocation();
  const navigate = useNavigate();
  const [active, setActive] = useState(getStored(TOUR_ACTIVE_KEY, false));
  const [stepIndex, setStepIndex] = useState(getStored(TOUR_STEP_KEY, 0));
  const [targetRect, setTargetRect] = useState(null);
  const pollRef = useRef(null);

  const steps = useMemo(() => socialTourSteps, []);
  const step = steps[stepIndex] || null;

  const stopPolling = () => {
    if (pollRef.current) {
      clearInterval(pollRef.current);
      pollRef.current = null;
    }
  };

  const updateTarget = () => {
    if (!step?.selector) {
      setTargetRect(null);
      return;
    }
    const el = document.querySelector(step.selector);
    if (!el) {
      setTargetRect(null);
      return;
    }
    el.scrollIntoView({ behavior: "smooth", block: "center" });
    const rect = el.getBoundingClientRect();
    setTargetRect(rect);
  };

  useEffect(() => {
    setStored(TOUR_ACTIVE_KEY, active);
  }, [active]);

  useEffect(() => {
    setStored(TOUR_STEP_KEY, stepIndex);
  }, [stepIndex]);

  useEffect(() => {
    if (!active || !step) return;
    if (step.route && location.pathname !== step.route) {
      const inSocial = location.pathname.startsWith("/dashboard/social");
      if (inSocial) {
        navigate(step.route);
      } else {
        stop();
      }
    }
  }, [active, step?.route]);

  useEffect(() => {
    if (!active || !step) return;
    stopPolling();
    updateTarget();
    pollRef.current = setInterval(() => {
      const el = document.querySelector(step.selector);
      if (el) {
        updateTarget();
        stopPolling();
      }
    }, 300);
    return stopPolling;
  }, [active, stepIndex, location.pathname]);

  const start = () => {
    setActive(true);
    setStepIndex(0);
  };

  const stop = () => {
    setActive(false);
    setTargetRect(null);
  };

  const next = () => {
    if (stepIndex < steps.length - 1) {
      setStepIndex((v) => v + 1);
    } else {
      stop();
    }
  };

  const prev = () => {
    setStepIndex((v) => Math.max(0, v - 1));
  };

  return (
    <TourContext.Provider value={{ active, step, stepIndex, steps, targetRect, start, stop, next, prev }}>
      {children}
      {active && step && targetRect && (
        <div className="fixed inset-0 z-[9999] pointer-events-none">
          <div className="absolute inset-0 bg-black/50" />
          <div
            className="absolute border-2 border-white rounded-xl shadow-[0_0_0_9999px_rgba(0,0,0,0.5)]"
            style={{
              top: Math.max(0, targetRect.top - 6),
              left: Math.max(0, targetRect.left - 6),
              width: Math.min(window.innerWidth, targetRect.width + 12),
              height: Math.min(window.innerHeight, targetRect.height + 12),
            }}
          />
          <div
            className="absolute max-w-sm w-[90vw] md:w-96 pointer-events-auto"
            style={{
              top: Math.min(window.innerHeight - 240, targetRect.bottom + 12),
              left: Math.min(window.innerWidth - 380, targetRect.left),
            }}
          >
            <div className="bg-white rounded-2xl shadow-xl border border-gray-100 p-4">
              <div className="text-[10px] font-black uppercase tracking-widest text-gray-400">
                Step {stepIndex + 1} of {steps.length}
              </div>
              <div className="mt-2 text-sm font-black text-gray-900">{step.title}</div>
              <div className="mt-2 text-xs text-gray-600">{step.body}</div>
              <div className="mt-4 flex items-center justify-between">
                <button
                  onClick={prev}
                  disabled={stepIndex === 0}
                  className="px-3 py-1.5 rounded-xl text-[10px] font-black uppercase bg-gray-100 disabled:opacity-50"
                >
                  Prev
                </button>
                <div className="flex gap-2">
                  <button
                    onClick={stop}
                    className="px-3 py-1.5 rounded-xl text-[10px] font-black uppercase bg-white border border-gray-200"
                  >
                    Exit
                  </button>
                  <button
                    onClick={next}
                    className="px-3 py-1.5 rounded-xl text-[10px] font-black uppercase bg-blue-600 text-white"
                  >
                    {stepIndex === steps.length - 1 ? "Finish" : "Next"}
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </TourContext.Provider>
  );
};

export const useTour = () => {
  const ctx = useContext(TourContext);
  if (!ctx) {
    throw new Error("useTour must be used within TourProvider");
  }
  return ctx;
};
